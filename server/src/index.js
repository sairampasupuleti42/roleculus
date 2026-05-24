// Express server: exposes /api/analyze that scrapes job URLs and runs LLM analysis.
import path from "node:path";
import fs from "node:fs/promises";
import express from "express";
import cors from "cors";
import multer from "multer";
import { scrapeJob } from "./scraper/index.js";
import { analyzeJob, listModels, warmUpModel, LLM_URL, DEFAULT_LLM_MODEL } from "./llm/client.js";
import {
  loadResume,
  setActiveResume,
  getActiveResumePath,
  DATA_DIR,
  RESUME_PATH,
} from "./resume/loader.js";
import { parseResume } from "./resume/parser.js";
import {
  logAction,
  requestLogger,
  startLogCleanup,
  LOG_DIR,
} from "./logger.js";

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(requestLogger);

// Minimal liveness ping — no I/O, no dependencies. Returns instantly so a
// caller (uptime monitor, load balancer, browser) can tell that the Node
// process is up and serving HTTP. For richer info use /api/health or
// /api/status.
app.get("/api/ping", (_req, res) => {
  res.json({ ok: true, service: "roleculus-server", time: new Date().toISOString() });
});

// Upload handler: in-memory, PDF only, 5 MB cap.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok =
      file.mimetype === "application/pdf" ||
      file.originalname.toLowerCase().endsWith(".pdf");
    cb(ok ? null : new Error("Only PDF files are accepted."), ok);
  },
});

// Health check — also confirms whether Ollama and the resume PDF are reachable.
app.get("/api/health", async (_req, res) => {
  let ollama = "down";
  try {
    const r = await fetch(`${LLM_URL}/api/tags`);
    if (r.ok) ollama = "up";
  } catch {
    /* ignore */
  }
  let resume = null;
  try {
    const r = await loadResume();
    resume = { source: r.source, chars: r.chars };
  } catch (e) {
    resume = { error: e.message };
  }
  res.json({ status: "ok", ollama, resume });
});

// Lists models installed in the local Ollama instance (GET /api/tags upstream).
app.get("/api/models", async (_req, res) => {
  try {
    const models = await listModels();
    logAction("models_listed", { count: models.length });
    res.json({ defaultModel: DEFAULT_LLM_MODEL, models });
  } catch (e) {
    logAction("models_list_failed", { error: e.message });
    res.status(502).json({
      error: `Could not reach Ollama at ${LLM_URL}: ${e.message}`,
      defaultModel: DEFAULT_LLM_MODEL,
      models: [],
    });
  }
});

// Returns the canonical resume text loaded from data/<resume>.pdf.
app.get("/api/resume", async (_req, res) => {
  try {
    const r = await loadResume();
    logAction("resume_view", { source: r.source, chars: r.chars });
    res.json({ source: r.source, chars: r.chars, text: r.text });
  } catch (e) {
    logAction("resume_view_failed", { error: e.message });
    res.status(500).json({ error: `Failed to load resume: ${e.message}` });
  }
});

// Streams the raw active resume PDF for inline preview in the client iframe.
app.get("/api/resume.pdf", async (_req, res) => {
  try {
    const active = await getActiveResumePath();
    const buf = await fs.readFile(active);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${path.basename(active)}"`
    );
    res.setHeader("Cache-Control", "no-store");
    res.send(buf);
  } catch (e) {
    logAction("resume_pdf_failed", { error: e.message });
    res.status(404).json({ error: `Resume PDF unavailable: ${e.message}` });
  }
});


// Accepts a new resume PDF, saves it to /data, and makes it the active one.
app.post("/api/resume", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded." });
    const safe =
      path.basename(req.file.originalname).replace(/[^a-zA-Z0-9._-]/g, "_") ||
      `upload-${Date.now()}.pdf`;
    const finalName = safe.toLowerCase().endsWith(".pdf") ? safe : `${safe}.pdf`;
    const dest = path.join(DATA_DIR, finalName);
    await fs.writeFile(dest, req.file.buffer);
    await setActiveResume(finalName);
    const r = await loadResume();

    // Persist parsed resume as a sibling .json (overwrite any prior copy).
    const jsonName = finalName.replace(/\.pdf$/i, ".json");
    const jsonPath = path.join(DATA_DIR, jsonName);
    try {
      await fs.unlink(jsonPath);
    } catch {
      /* no previous .json — nothing to clean up */
    }
    const payload = {
      source: r.source,
      chars: r.chars,
      bytes: req.file.size,
      parsedAt: new Date().toISOString(),
      ...parseResume(r.text),
      text: r.text,
    };
    await fs.writeFile(jsonPath, JSON.stringify(payload, null, 2), "utf8");

    logAction("resume_uploaded", {
      source: r.source,
      chars: r.chars,
      bytes: req.file.size,
      json: jsonName,
    });
    res.json({ source: r.source, chars: r.chars, json: jsonName });
  } catch (e) {
    logAction("resume_upload_failed", { error: e.message });
    res.status(400).json({ error: e.message });
  }
});

// Returns the list of locally installed Ollama models.
app.get("/api/models-legacy", async (_req, res) => {
  try {
    const models = await listModels();
    res.json({ models });
  } catch (e) {
    logAction("models_list_failed", { error: e.message });
    res.status(502).json({ error: `Failed to list models: ${e.message}`, models: [] });
  }
});

// Verbose runtime status — meant for a "diagnostics" panel, not for liveness
// probes. Use /api/health for that. Reports uptime, env, Ollama reachability,
// installed-model count, and resume metadata. Never throws — every section is
// guarded so partial failures still produce useful output.
const STARTED_AT = Date.now();
app.get("/api/status", async (_req, res) => {
  const startedAtIso = new Date(STARTED_AT).toISOString();
  const uptimeSec = Math.round((Date.now() - STARTED_AT) / 1000);

  // Ollama probe — reachability + installed model count.
  let llm = { url: LLM_URL, reachable: false, defaultModel: DEFAULT_LLM_MODEL, modelCount: 0 };
  try {
    const models = await listModels();
    llm.reachable = true;
    llm.modelCount = models.length;
    llm.hasDefaultModel = models.some((m) => m.name === DEFAULT_LLM_MODEL);
  } catch (e) {
    llm.error = e.message;
  }

  // Resume probe — source + size, or the error that prevented loading.
  let resume;
  try {
    const r = await loadResume();
    resume = { source: r.source, chars: r.chars, path: RESUME_PATH };
  } catch (e) {
    resume = { error: e.message, path: RESUME_PATH };
  }

  const mem = process.memoryUsage();
  res.json({
    status: "ok",
    startedAt: startedAtIso,
    uptimeSec,
    node: process.version,
    pid: process.pid,
    platform: `${process.platform}/${process.arch}`,
    env: process.env.NODE_ENV || "development",
    memory: {
      rssMb: +(mem.rss / 1024 / 1024).toFixed(1),
      heapUsedMb: +(mem.heapUsed / 1024 / 1024).toFixed(1),
    },
    llm,
    resume,
    logDir: LOG_DIR,
  });
  logAction("status_viewed", { uptimeSec, llmReachable: llm.reachable });
});

/**
 * POST /api/analyze
 * body: { urls: string[], model?: string, resume?: string }
 * Returns: { results: Array<{ url, job?, analysis?, error? }>, resumeSource }
 *
 * Resume is ALWAYS taken from the canonical PDF on disk; the optional
 * `resume` body field is ignored (kept for backwards-compat).
 */
app.post("/api/analyze", async (req, res) => {
  const { urls, model } = req.body ?? {};
  const startedAt = Date.now();

  if (!Array.isArray(urls) || urls.length === 0) {
    logAction("analyze_rejected", { reason: "missing_urls" });
    return res.status(400).json({ error: "Provide a non-empty `urls` array." });
  }

  let resumeRec;
  try {
    resumeRec = await loadResume();
  } catch (e) {
    logAction("analyze_failed", { reason: "resume_unavailable", error: e.message });
    return res
      .status(500)
      .json({ error: `Resume file unavailable (${RESUME_PATH}): ${e.message}` });
  }

  logAction("analyze_started", {
    urlCount: urls.length,
    model: model || null,
    resumeSource: resumeRec.source,
  });

  // Scrape sequentially (shared Playwright browser), but pipeline the LLM
  // calls: kick off generation for job N as soon as it's scraped, so it runs
  // in parallel with the scrape for job N+1. Each entry holds the in-flight
  // promise that resolves to the final result row.
  const pending = [];
  for (const url of urls) {
    let job;
    try {
      job = await scrapeJob(url);
    } catch (e) {
      logAction("job_scrape_failed", { url, error: e.message });
      pending.push(Promise.resolve({ url, error: e.message }));
      continue;
    }
    const p = analyzeJob({ job, resume: resumeRec.text, model })
      .then(
        (analysis) => ({ url, job, analysis }),
        (e) => ({ url, job, analysis: { error: `LLM call failed: ${e.message}` } })
      )
      .then((row) => {
        logAction("job_analyzed", {
          url: row.url,
          source: row.job?.source,
          title: row.job?.title,
          company: row.job?.company,
          skillsCount: row.job?.skills?.length ?? 0,
          matchScore:
            typeof row.analysis?.match_score === "number"
              ? row.analysis.match_score
              : null,
          llmError: row.analysis?.error || null,
        });
        return row;
      });
    pending.push(p);
  }
  const results = await Promise.all(pending);

  logAction("analyze_completed", {
    urlCount: urls.length,
    durationMs: Date.now() - startedAt,
    successes: results.filter((r) => !r.error).length,
    failures: results.filter((r) => r.error).length,
  });

  res.json({ results, resumeSource: resumeRec.source });
});

const PORT = process.env.PORT || 5174;
app.listen(PORT, async () => {
  console.log(`[job-match] server listening on http://127.0.0.1:${PORT}`);
  console.log(`[job-match] LLM target:   ${LLM_URL}`);

  // Pre-load the default model into VRAM so the first user analysis is warm.
  warmUpModel().then((ok) => {
    console.log(
      ok
        ? `[roleculus] Warmed model:  ${DEFAULT_LLM_MODEL}`
        : `[roleculus] Warm-up skipped (Ollama unreachable or model missing).`
    );
  });
  console.log(`[job-match] Resume file:  ${RESUME_PATH}`);
  console.log(`[job-match] Log dir:      ${LOG_DIR} (retention: 2 days)`);
  try {
    const r = await loadResume();
    console.log(`[roleculus] Resume loaded: ${r.source} (${r.chars} chars)`);
  } catch (e) {
    console.warn(`[roleculus] WARNING: could not load resume: ${e.message}`);
  }
  startLogCleanup();
  logAction("server_started", { port: PORT, resumeSource: RESUME_PATH });
});
