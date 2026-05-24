// Centralised, reusable strings for the Roleculus UI.
// Keep all user-visible brand copy + repeated labels here so changes propagate
// in one edit instead of being scattered across components.
export const BRAND = {
    /** Full product name, used as the proper noun in prose. */
    name: "roleculus",
    /** Wordmark split — first half rendered in --fg, second in --primary. */
    wordmark: { head: "role", tail: "culus" },
    /** Two-letter monogram for square tiles / favicons. */
    monogram: "RC",
    /** Short tagline shown in the header. */
    tagline: "An eye into every JD· Privacy-first resume analyzer powered by local LLMs.",
    /** Long marketing description (OG / hero). */
    description: "Privacy-first local-LLM resume × job description analyzer powered by Ollama.",
    /** Public site (used for canonical / OG when not overridden). */
    url: "https://roleculus.web.app/",
};
// Frequently reused UI strings.
export const UI = {
    cta: {
        analyze: "Analyze",
        analyzing: "Analyzing…",
        uploadResume: "Upload Resume",
        uploading: "Uploading…",
        openExternal: "Open ↗",
    },
    labels: {
        resume: "Resume",
        urls: "Job posting URLs",
        modelRun: "Model & run",
        model: "Model",
        output: "Match Insights",
        dropzone: "Drop your resume PDF here",
        dropzoneHint: "or click to browse · PDF only",
        dropzoneRelease: "Release to upload",
    },
    placeholders: {
        urls: "Paste a job URL and press Enter…",
        modelsLoading: "Loading models…",
        modelsMissing: "No models — type one",
    },
    status: {
        scraping: "Scraping & analyzing… this may take a moment.",
        noResumeYet: "No files to show preview — upload a PDF to analyze.",
        resumeReady: "Ready for analysis",
        /** Tooltip text for the Ollama health pill. */
        ollama: (state) => {
            if (state === "up")
                return "Your local Ollama instance is humming along.";
            if (state === "down")
                return "Ollama isn't responding. Run `ollama serve` to wake it up.";
            return "Pinging Ollama…";
        },
        /** Short label shown inside the Ollama health pill. */
        ollamaLabel: (state) => {
            if (state === "up")
                return "Local LLM · Online";
            if (state === "down")
                return "Local LLM · Offline";
            return "Local LLM · Checking…";
        },
    },
    errors: {
        noUrls: "Add at least one job URL.",
        noResume: "Resume file is not loaded on the server yet.",
        pdfOnly: "Only PDF files are accepted.",
    },
    toasts: {
        uploadSuccessTitle: "Resume uploaded",
        uploadSuccessMsg: (name) => `${name} is ready for analysis.`,
        uploadErrorTitle: "Upload failed",
        analyzeStartTitle: "Analyzing jobs…",
        analyzeStartMsg: "Scraping job postings & running the model.",
        analyzeDoneTitle: "Analysis complete",
        analyzeDoneMsg: (n) => `${n} job${n === 1 ? "" : "s"} analyzed.`,
        serverErrorTitle: "Something went wrong",
    },
};
/** Footer / credits. */
export const FOOTER = {
    copyright: (year) => `© ${year} ${BRAND.name}. Crafted with curiosity, shipped with intent.`,
    builtWith: "100% on-device · React · Vite · Express · Ollama.",
    developer: {
        name: "Sairam Pasupuleti",
        role: "AI Practice · Full-stack engineer",
        tagline: "Turning prompts into products.",
        github: "https://github.com/sairampasupuleti42",
        linkedin: "https://www.linkedin.com/in/sairampasupuleti/",
    },
};
