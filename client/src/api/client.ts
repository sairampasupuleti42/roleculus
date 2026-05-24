// Thin wrapper around fetch() for our Express backend.
// In dev: VITE_API_BASE_URL is empty, so we call relative `/api/*` and Vite
//         proxies them to http://127.0.0.1:5174 (see vite.config.ts).
// In prod: set VITE_API_BASE_URL to the deployed server origin
//         (e.g. https://roleculus-server.onrender.com) at build time.
import type { AnalyzeResponse } from "../types";

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");
const api = (p: string) => `${API_BASE}${p}`;

export async function analyzeJobs(params: {
  urls: string[];
  model?: string;
}): Promise<AnalyzeResponse> {
  const r = await fetch(api("/api/analyze"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!r.ok) {
    const msg = await r.text().catch(() => "");
    throw new Error(`Server error ${r.status}: ${msg.slice(0, 200)}`);
  }
  return r.json();
}

export interface HealthInfo {
  status: string;
  ollama: "up" | "down";
  resume: { source?: string; chars?: number; error?: string } | null;
}

export async function checkHealth(): Promise<HealthInfo> {
  const r = await fetch(api("/api/health"));
  if (!r.ok) throw new Error(`Health check failed: ${r.status}`);
  return r.json();
}

export async function fetchResume(): Promise<{ source: string; chars: number; text: string }> {
  const r = await fetch(api("/api/resume"));
  if (!r.ok) {
    const msg = await r.text().catch(() => "");
    throw new Error(`Resume load failed (${r.status}): ${msg.slice(0, 200)}`);
  }
  return r.json();
}

/**
 * Upload a PDF as the new active resume. Returns the new source filename.
 */
export async function uploadResume(file: File): Promise<{ source: string; chars: number }> {
  const fd = new FormData();
  fd.append("file", file);
  const r = await fetch(api("/api/resume"), { method: "POST", body: fd });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `Upload failed (${r.status})`);
  return data;
}

export interface OllamaModel {
  name: string;
  size: number | null;
  modified: string | null;
}

export async function fetchModels(): Promise<OllamaModel[]> {
  const r = await fetch(api("/api/models"));
  const data = await r.json().catch(() => ({ models: [] }));
  // Server returns { models } on success, { error, models: [] } on failure.
  return Array.isArray(data.models) ? data.models : [];
}
