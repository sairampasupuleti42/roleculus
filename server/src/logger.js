// Lightweight append-only JSONL action logger.
// - Writes to logs/actions-YYYY-MM-DD.log (one JSON object per line).
// - Rotates by date (file name based on UTC day).
// - Removes any log file older than RETENTION_DAYS on startup and every 6 hours.
//
// Path is configurable via LOG_DIR env; default = <repo>/logs.

import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_LOG_DIR = path.resolve(__dirname, "../../logs");
export const LOG_DIR = process.env.LOG_DIR
  ? path.resolve(process.env.LOG_DIR)
  : DEFAULT_LOG_DIR;

const RETENTION_DAYS = Number(process.env.LOG_RETENTION_DAYS || 2);
const CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000; // every 6 hours

function ensureDir() {
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  } catch (e) {
    if (e.code !== "EEXIST") throw e;
  }
}

function fileForToday() {
  const d = new Date();
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return path.join(LOG_DIR, `actions-${yyyy}-${mm}-${dd}.log`);
}

/**
 * Append a single user-action event. Fire-and-forget; failures are logged
 * to the console but never thrown to the caller.
 */
export function logAction(event, details = {}) {
  ensureDir();
  const line =
    JSON.stringify({
      ts: new Date().toISOString(),
      event,
      ...details,
    }) + "\n";
  fs.appendFile(fileForToday(), line, (err) => {
    if (err) console.warn(`[logger] failed to write action log: ${err.message}`);
  });
}

/**
 * Delete any actions-*.log file older than RETENTION_DAYS (by mtime).
 * Returns the list of removed file names.
 */
export async function cleanupOldLogs() {
  ensureDir();
  const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  let removed = [];
  let entries;
  try {
    entries = await fsp.readdir(LOG_DIR);
  } catch (e) {
    if (e.code === "ENOENT") return [];
    throw e;
  }
  for (const name of entries) {
    if (!/^actions-\d{4}-\d{2}-\d{2}\.log$/.test(name)) continue;
    const full = path.join(LOG_DIR, name);
    try {
      const st = await fsp.stat(full);
      if (st.mtimeMs < cutoff) {
        await fsp.unlink(full);
        removed.push(name);
      }
    } catch (e) {
      console.warn(`[logger] cleanup skipped ${name}: ${e.message}`);
    }
  }
  if (removed.length) {
    console.log(`[logger] removed ${removed.length} old log file(s): ${removed.join(", ")}`);
  }
  return removed;
}

/**
 * Express middleware: log every incoming request as a "request" event.
 * Skips noisy /api/health probes.
 */
export function requestLogger(req, _res, next) {
  if (req.path === "/api/health") return next();
  logAction("request", {
    method: req.method,
    path: req.path,
    ip: req.ip,
  });
  next();
}

/**
 * Start periodic log cleanup. Runs once immediately, then every 6 hours.
 * Returns the interval handle (unref'd so it never blocks shutdown).
 */
export function startLogCleanup() {
  cleanupOldLogs().catch((e) =>
    console.warn(`[logger] initial cleanup failed: ${e.message}`)
  );
  const h = setInterval(() => {
    cleanupOldLogs().catch((e) =>
      console.warn(`[logger] cleanup failed: ${e.message}`)
    );
  }, CLEANUP_INTERVAL_MS);
  h.unref();
  return h;
}
