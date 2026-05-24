// Loads the currently uploaded resume PDF from /data and exposes its text +
// binary path. The active file is tracked by writing the basename to
// data/.active-resume so uploads survive server restarts. No bundled default:
// analysis only runs against a user-uploaded resume. Override with RESUME_PATH.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
// pdf-parse ships a debug branch that reads a sample file when imported as the
// entry module. Importing the inner file avoids that branch entirely.
import pdfParse from "pdf-parse/lib/pdf-parse.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.resolve(__dirname, "../../../data");
const POINTER_FILE = path.join(DATA_DIR, ".active-resume");

// If RESUME_PATH is set it always wins (and the pointer file is ignored).
const RESUME_PATH_OVERRIDE = process.env.RESUME_PATH
  ? path.resolve(process.env.RESUME_PATH)
  : null;

let _activePath = RESUME_PATH_OVERRIDE;
let _cache = null; // { path, text, chars, mtimeMs, source }

function isSafeBasename(name) {
  return !!name && !name.includes("/") && !name.includes("\\") && !name.includes("..");
}

async function ensureActivePath() {
  if (RESUME_PATH_OVERRIDE) return RESUME_PATH_OVERRIDE;
  if (_activePath) return _activePath;
  try {
    const raw = (await fs.readFile(POINTER_FILE, "utf8")).trim();
    if (isSafeBasename(raw)) {
      const candidate = path.join(DATA_DIR, raw);
      await fs.stat(candidate); // verify it still exists
      _activePath = candidate;
      return _activePath;
    }
  } catch {
    /* no pointer file yet, or the pointed-at file is missing */
  }
  return null;
}

export async function getActiveResumePath() {
  return ensureActivePath();
}

/**
 * Switch the active resume to <basename> (must already exist in DATA_DIR).
 * Writes the pointer file so the choice is sticky across restarts.
 */
export async function setActiveResume(basename) {
  if (RESUME_PATH_OVERRIDE) {
    throw new Error("RESUME_PATH env var is set; cannot switch active resume at runtime.");
  }
  if (!isSafeBasename(basename)) throw new Error("Invalid resume filename.");
  const full = path.join(DATA_DIR, basename);
  await fs.stat(full); // throws if missing
  await fs.writeFile(POINTER_FILE, basename, "utf8");
  _activePath = full;
  _cache = null;
  return full;
}

/**
 * Read + parse the currently uploaded resume PDF. Cached; re-reads automatically
 * if the file has been modified on disk. Throws when no resume has been uploaded.
 */
export async function loadResume() {
  const active = await ensureActivePath();
  if (!active) {
    const err = new Error("No resume uploaded yet. Upload a PDF to begin.");
    err.code = "NO_RESUME";
    throw err;
  }
  const stat = await fs.stat(active);
  if (_cache && _cache.path === active && _cache.mtimeMs === stat.mtimeMs) return _cache;

  const buf = await fs.readFile(active);
  const parsed = await pdfParse(buf);
  const text = (parsed.text || "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();

  _cache = {
    path: active,
    text,
    chars: text.length,
    mtimeMs: stat.mtimeMs,
    source: path.basename(active),
  };
  return _cache;
}

// Back-compat alias used by index.js startup log.
export const RESUME_PATH = RESUME_PATH_OVERRIDE || "(none — awaiting upload)";
