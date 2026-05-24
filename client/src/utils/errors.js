// Maps raw fetch / server / Node errors into friendly, user-facing copy.
// Goals:
//  - Never show JSON payloads, status codes, or stack traces in toasts.
//  - Recognize common Node/fetch failure modes and translate them.
/** Detect & strip a `Resume load failed (500): {"error":"..."}` style wrapper. */
function unwrapServerJson(msg) {
    // Matches: `something (NNN): {...json...}`
    const m = msg.match(/\(\d{3}\):\s*(\{.*\}|\[.*\]|.+)$/s);
    if (!m)
        return msg;
    const tail = m[1].trim();
    try {
        const obj = JSON.parse(tail);
        if (obj && typeof obj === "object") {
            return String(obj.error || obj.message || tail);
        }
    }
    catch {
        /* not JSON — fall through */
    }
    return tail;
}
/**
 * Convert any thrown Error / string into a friendly title + message.
 * Context lets us pick a sensible title when none is obvious.
 */
export function humanizeError(err, context = "generic") {
    const raw = err instanceof Error ? err.message : String(err ?? "");
    const lower = raw.toLowerCase();
    const inner = unwrapServerJson(raw);
    const innerLower = inner.toLowerCase();
    // No resume uploaded yet (server NO_RESUME or similar copy).
    if (innerLower.includes("no resume") ||
        innerLower.includes("no_resume") ||
        innerLower.includes("upload a pdf") ||
        innerLower.includes("uploaded yet")) {
        return {
            title: "No resume uploaded yet",
            message: "Drop a PDF in the upload zone on the left to get started.",
        };
    }
    // Missing resume PDF on the server (ENOENT).
    if (innerLower.includes("enoent") || innerLower.includes("no such file")) {
        const fileMatch = inner.match(/'([^']+\.pdf)'/i);
        const file = fileMatch ? fileMatch[1].split(/[\\/]/).pop() : null;
        return {
            title: "Resume not found on server",
            message: file
                ? `Couldn’t locate ${file} in the data folder. Upload a PDF to continue.`
                : "The resume PDF is missing from the data folder. Upload one to continue.",
        };
    }
    // PDF parsing failed.
    if (innerLower.includes("failed to load resume") || innerLower.includes("pdf-parse")) {
        return {
            title: "Couldn’t read the resume",
            message: "The PDF on the server is unreadable or corrupted. Try uploading it again.",
        };
    }
    // Ollama / LLM not running.
    if (innerLower.includes("econnrefused") ||
        innerLower.includes("ollama") && innerLower.includes("down")) {
        return {
            title: "Ollama isn’t running",
            message: "Start Ollama (`ollama serve`) and make sure the chosen model is pulled.",
        };
    }
    // Headers / body timeout from the LLM.
    if (innerLower.includes("headers_timeout") || innerLower.includes("body_timeout")) {
        return {
            title: "Model took too long to respond",
            message: "The local model timed out. Try a smaller model or fewer URLs.",
        };
    }
    // Fetch failed (network down / dev server not reachable).
    if (lower === "failed to fetch" || lower.includes("network") || lower.includes("fetch failed")) {
        return {
            title: "Can’t reach the server",
            message: "The backend is offline or unreachable. Is it running on port 5174?",
        };
    }
    // Scrape failures (LinkedIn / Indeed blocked, etc.).
    if (innerLower.includes("scrape") || innerLower.includes("playwright") || innerLower.includes("timeout")) {
        return {
            title: "Couldn’t fetch the job posting",
            message: "The site may be blocking automated access. Try a different URL or paste the description manually.",
        };
    }
    // Upload-specific.
    if (context === "upload") {
        if (innerLower.includes("only pdf") || innerLower.includes("pdf only")) {
            return { title: "PDF only", message: "Please upload a .pdf file." };
        }
        if (innerLower.includes("too large") || innerLower.includes("limit")) {
            return { title: "File too large", message: "Choose a PDF under 10 MB." };
        }
        return {
            title: "Upload failed",
            message: inner || "We couldn’t save the file. Please try again.",
        };
    }
    // Context-specific fallbacks.
    const titles = {
        resume: "Resume unavailable",
        analyze: "Analysis failed",
        upload: "Upload failed",
        health: "Server unreachable",
        generic: "Something went wrong",
    };
    const fallbackMessages = {
        resume: "Upload a PDF resume to begin analyzing job posts.",
        analyze: "Couldn’t complete the analysis. Check the URLs and try again.",
        upload: "We couldn’t save the file. Please try again.",
        health: "The backend isn’t responding. Make sure the server is running on port 5174.",
        generic: "Please try again.",
    };
    return {
        title: titles[context],
        message: inner.length > 160
            ? inner.slice(0, 157) + "…"
            : inner || fallbackMessages[context],
    };
}
