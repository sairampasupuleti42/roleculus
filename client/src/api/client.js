export async function analyzeJobs(params) {
    const r = await fetch("/api/analyze", {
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
export async function checkHealth() {
    const r = await fetch("/api/health");
    if (!r.ok)
        throw new Error(`Health check failed: ${r.status}`);
    return r.json();
}
export async function fetchResume() {
    const r = await fetch("/api/resume");
    if (!r.ok) {
        const msg = await r.text().catch(() => "");
        throw new Error(`Resume load failed (${r.status}): ${msg.slice(0, 200)}`);
    }
    return r.json();
}
/**
 * Upload a PDF as the new active resume. Returns the new source filename.
 */
export async function uploadResume(file) {
    const fd = new FormData();
    fd.append("file", file);
    const r = await fetch("/api/resume", { method: "POST", body: fd });
    const data = await r.json().catch(() => ({}));
    if (!r.ok)
        throw new Error(data.error || `Upload failed (${r.status})`);
    return data;
}
export async function fetchModels() {
    const r = await fetch("/api/models");
    const data = await r.json().catch(() => ({ models: [] }));
    // Server returns { models } on success, { error, models: [] } on failure.
    return Array.isArray(data.models) ? data.models : [];
}
