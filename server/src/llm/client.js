// Thin client for the local Ollama LLM at http://127.0.0.1:11434.
// Uses /api/generate with format=json so we get strict JSON back.

import { Agent } from "undici";

export const LLM_URL = process.env.LLM_URL || "http://127.0.0.1:11434";
export const DEFAULT_LLM_MODEL = process.env.LLM_MODEL || "llama3.2:latest";

// Local LLM generations can take many minutes on a cold model. The default
// undici headersTimeout (5 min) trips with stream:false because Ollama only
// sends headers after the whole response is buffered. We use stream:true
// below, but also bump the timeouts here so even pathological calls don't
// abort early. 0 = no timeout.
const HEADERS_TIMEOUT_MS = Number(process.env.LLM_HEADERS_TIMEOUT_MS) || 0;
const BODY_TIMEOUT_MS = Number(process.env.LLM_BODY_TIMEOUT_MS) || 0;
const llmDispatcher = new Agent({
  headersTimeout: HEADERS_TIMEOUT_MS,
  bodyTimeout: BODY_TIMEOUT_MS,
  keepAliveTimeout: 60_000,
  keepAliveMaxTimeout: 600_000,
});

// Describe a thrown fetch() error (TypeError: fetch failed) by drilling into
// the undici `cause` so callers learn whether it was ECONNREFUSED, a timeout,
// a proxy issue, etc. — instead of just "fetch failed".
function describeFetchError(err) {
  const cause = err?.cause;
  const code = cause?.code || cause?.errno;
  const detail = cause?.message || cause?.toString?.();
  const proxy =
    process.env.HTTPS_PROXY ||
    process.env.https_proxy ||
    process.env.HTTP_PROXY ||
    process.env.http_proxy;
  const parts = [err?.message || "fetch failed"];
  if (code) parts.push(`code=${code}`);
  if (detail && detail !== err?.message) parts.push(detail);
  if (proxy) parts.push(`(env proxy set: ${proxy})`);
  return parts.join(" | ");
}

async function ollamaFetch(pathname, init) {
  try {
    return await fetch(`${LLM_URL}${pathname}`, { ...init, dispatcher: llmDispatcher });
  } catch (err) {
    throw new Error(
      `Cannot reach Ollama at ${LLM_URL}${pathname}: ${describeFetchError(err)}`
    );
  }
}

/**
 * Query Ollama for the list of installed models.
 * Returns [{ name, size, modified }] sorted alphabetically.
 * Throws if Ollama is unreachable.
 */
export async function listModels() {
  const r = await ollamaFetch(`/api/tags`);
  if (!r.ok) {
    const text = await r.text().catch(() => "");
    throw new Error(`Ollama ${r.status}: ${text.slice(0, 200)}`);
  }
  const data = await r.json();
  const models = Array.isArray(data?.models) ? data.models : [];
  return models
    .map((m) => ({
      name: m.name,
      size: m.size ?? null,
      modified: m.modified_at ?? null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function buildPrompt({ job, resume }) {
  // Aggressive trimming keeps the prompt small so generation is fast on
  // local models. The full JD/resume rarely improves match quality past ~3k
  // chars; the salient skills are dense in the first portion of each.
  const jd = (job.description || "").slice(0, 3000);
  const cv = (resume || "").slice(0, 3000);
  return `You are a senior technical recruiter. Compare the candidate's resume to the job
and return STRICT JSON (no prose) with this exact shape:

{
  "match_score": <integer 0-100>,
  "summary": "<one-sentence verdict>",
  "matched_skills": ["..."],
  "missing_skills": ["..."],
  "recommendations": ["actionable items, max 5"]
}

# JOB
Title: ${job.title || "(unknown)"}
Company: ${job.company || "(unknown)"}
Location: ${job.location || "(unknown)"}
Experience: ${job.experience || "(unknown)"}
Skills (parsed): ${(job.skills || []).join(", ") || "(none parsed)"}
Description:
${jd}

# RESUME
${cv}
`;
}

// Keep the model loaded in VRAM between requests so the first call after a
// short idle period doesn't pay the cold-start cost again.
const KEEP_ALIVE = process.env.LLM_KEEP_ALIVE || "30m";
const NUM_PREDICT = Number(process.env.LLM_NUM_PREDICT) || 400;
const NUM_CTX = Number(process.env.LLM_NUM_CTX) || 4096;

/**
 * Ask Ollama to load the model into memory without generating tokens.
 * Fire-and-forget at server start so the first user analysis is already warm.
 */
export async function warmUpModel(model) {
  const chosen = model || DEFAULT_LLM_MODEL;
  try {
    const r = await ollamaFetch(`/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: chosen, prompt: "", keep_alive: KEEP_ALIVE }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

/**
 * Run an LLM analysis for one job vs. the resume.
 * Returns the parsed JSON object the model produced.
 *
 * Uses Ollama streaming so headers arrive immediately and undici doesn't
 * trip its headersTimeout on slow / cold-start generations.
 */
export async function analyzeJob({ job, resume, model }) {
  const chosen = model || DEFAULT_LLM_MODEL;
  const body = {
    model: chosen,
    prompt: buildPrompt({ job, resume }),
    stream: true,
    format: "json",
    keep_alive: KEEP_ALIVE,
    options: {
      temperature: 0.2,
      num_predict: NUM_PREDICT,
      num_ctx: NUM_CTX,
    },
  };

  const r = await ollamaFetch(`/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!r.ok) {
    const text = await r.text().catch(() => "");
    if (r.status === 404 && /model .* not found/i.test(text)) {
      throw new Error(
        `Model "${chosen}" is not installed in Ollama. Run \`ollama pull ${chosen}\` or pick another model.`
      );
    }
    throw new Error(`Ollama ${r.status}: ${text.slice(0, 200)}`);
  }

  // Stream NDJSON. Each line: {"response":"<token>","done":false,...}
  const reader = r.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let out = "";
  let streamErr = null;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      try {
        const j = JSON.parse(line);
        if (j.error) streamErr = j.error;
        if (typeof j.response === "string") out += j.response;
      } catch {
        /* ignore malformed line */
      }
    }
  }
  if (streamErr) throw new Error(`Ollama stream error: ${streamErr}`);

  return parseModelJson(out);
}

/**
 * Best-effort JSON parser for LLM output. Handles models that don't honor
 * format=json strictly — strips markdown fences, finds the first balanced
 * JSON object, fixes trailing commas / smart quotes. Falls back to { raw }.
 */
function parseModelJson(out) {
  const text = (out || "").trim();
  if (!text) return { raw: "" };

  // Direct parse first (fast path when format=json works).
  try {
    return JSON.parse(text);
  } catch {
    /* fall through to cleaning */
  }

  const candidates = [];

  // 1. ```json ... ``` or ``` ... ``` fenced block
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) candidates.push(fence[1].trim());

  // 2. First balanced { ... } object, scanned with brace depth.
  const obj = extractBalancedJson(text);
  if (obj) candidates.push(obj);

  // 3. Whole text as-is (last resort, after cleanup).
  candidates.push(text);

  for (const c of candidates) {
    const cleaned = cleanJsonish(c);
    try {
      return JSON.parse(cleaned);
    } catch {
      /* try next */
    }
  }
  return { raw: text };
}

function extractBalancedJson(text) {
  const start = text.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

function cleanJsonish(s) {
  return s
    // smart quotes -> straight quotes
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    // trailing commas before } or ]
    .replace(/,(\s*[}\]])/g, "$1")
    .trim();
}
