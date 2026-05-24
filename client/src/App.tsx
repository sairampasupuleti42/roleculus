import { useEffect, useState } from "react";
import {
  analyzeJobs,
  checkHealth,
  fetchResume,
  fetchModels,
  type HealthInfo,
} from "./api/client";
import type { AnalyzeResultItem } from "./types";
import ResumePanel from "./components/ResumePanel";
import JobCard from "./components/JobCard";
import Logo from "./components/Logo";
import ProfileCard from "./components/ProfileCard";
import UrlTagsInput from "./components/UrlTagsInput";
import { ToastStack, useToasts } from "./components/Toasts";
import { BRAND, FOOTER, UI } from "./constants";
import { humanizeError } from "./utils/errors";
import { analyzeResume, type ResumeProfile } from "./utils/resumeAnalyzer";

export default function App() {
  const [urls, setUrls] = useState<string[]>(["https://www.linkedin.com/jobs/view/4369091872"]);
  const [model, setModel] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<AnalyzeResultItem[]>([]);
  const [, setHealth] = useState<HealthInfo | null>(null);
  const [ollama, setOllama] = useState<"up" | "down" | "unknown">("unknown");
  const [resumeText, setResumeText] = useState<string>("");
  const [resumeSource, setResumeSource] = useState<string>("");
  const [resumeProfile, setResumeProfile] = useState<ResumeProfile | null>(null);
  const [, setResumeReloadKey] = useState(0);
  const { toasts, push: pushToast, dismiss } = useToasts();

  // Probe backend + load the canonical resume PDF + Ollama models on mount.
  useEffect(() => {
    checkHealth()
      .then((h) => {
        setHealth(h);
        setOllama(h.ollama === "up" ? "up" : "down");
      })
      .catch((e) => {
        setOllama("down");
        const h = humanizeError(e, "health");
        pushToast({ kind: "error", title: h.title, message: h.message });
      });
    // No initial resume fetch: analysis only runs against a user-uploaded PDF.
    fetchModels()
      .then((list) => {
        const names = list.map((m) => m.name);
        setModels(names);
        if (names.length > 0) setModel(names[0]);
      })
      .catch(() => setModels([]))
      .finally(() => setModelsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onAnalyze = async () => {
    setError(null);
    setResults([]);
    const cleanUrls = urls.map((s) => s.trim()).filter(Boolean);

    if (cleanUrls.length === 0) {
      setError(UI.errors.noUrls);
      pushToast({ kind: "error", title: UI.errors.noUrls });
      return;
    }
    if (!resumeText) {
      setError(UI.errors.noResume);
      pushToast({ kind: "error", title: UI.errors.noResume });
      return;
    }

    setLoading(true);
    pushToast({
      kind: "info",
      title: UI.toasts.analyzeStartTitle,
      message: UI.toasts.analyzeStartMsg,
    });
    try {
      const res = await analyzeJobs({ urls: cleanUrls, model });
      setResults(res.results);
      pushToast({
        kind: "success",
        title: UI.toasts.analyzeDoneTitle,
        message: UI.toasts.analyzeDoneMsg(res.results.length),
      });
    } catch (e) {
      const h = humanizeError(e, "analyze");
      setError(`${h.title} — ${h.message}`);
      pushToast({ kind: "error", title: h.title, message: h.message });
    } finally {
      setLoading(false);
    }
  };

  const onResumeUploaded = async (info: { source: string; chars: number }) => {
    setResumeSource(info.source);
    setResumeReloadKey((k) => k + 1);
    pushToast({
      kind: "success",
      title: UI.toasts.uploadSuccessTitle,
      message: UI.toasts.uploadSuccessMsg(info.source),
    });
    try {
      const r = await fetchResume();
      setResumeText(r.text);
      setResumeProfile(analyzeResume(r.text));
    } catch (e) {
      const h = humanizeError(e, "resume");
      setError(`${h.title} — ${h.message}`);
      pushToast({ kind: "error", title: h.title, message: h.message });
    }
  };

  const onResumeError = (msg: string) => {
    const h = humanizeError(msg, "upload");
    pushToast({ kind: "error", title: h.title, message: h.message });
  };

  return (
    <div className="app">
      <a href="#main" className="sr-only">Skip to main content</a>
      <header className="app__header" role="banner">
        <div className="app__brand">
          <a href="/" aria-label={`${BRAND.name} home`} className="app__brand-link">
            <Logo height={40} />
          </a>
          <p className="app__tag">{BRAND.tagline}</p>
          {/* Visually hidden H1 keeps a single, crawlable page heading. */}
          <h1 className="sr-only">{BRAND.name} — {BRAND.tagline}</h1>
        </div>
        <span className={`pill pill--${ollama}`} title={UI.status.ollama(ollama)}>
          {UI.status.ollamaLabel(ollama)}
        </span>
      </header>

      <section className="app__grid" id="main" aria-label="Resume and job analysis workspace">
        {/* LEFT COLUMN (~30%) — controls: resume upload, URLs, model & run */}
        <div className="app__col app__col--left">
          <ResumePanel
            source={resumeSource}
            onUploaded={onResumeUploaded}
            onError={onResumeError}
          />

          {/* 1. URLs tags + inline Analyze action */}
          <div className="panel">
            <div className="panel__head">
              <label className="panel__label" htmlFor="urls">
                <IconLink /> {UI.labels.urls}
              </label>
              <button
                className="btn btn--primary btn--sm"
                onClick={onAnalyze}
                disabled={loading || !resumeProfile}
                title={!resumeProfile ? "Upload a resume PDF to enable analysis" : undefined}
              >
                {loading ? (
                  <><Spinner /> {UI.cta.analyzing}</>
                ) : (
                  <><IconPlay /> {UI.cta.analyze}</>
                )}
              </button>
            </div>
            <UrlTagsInput
              id="urls"
              value={urls}
              onChange={setUrls}
              placeholder={UI.placeholders.urls}
              ariaLabel={UI.labels.urls}
            />
            <div className="panel__hint muted">
              Tip: paste URLs separated by commas, spaces, or newlines · LinkedIn / Indeed / Naukri supported.
            </div>
          </div>

          {/* 2. Model selector */}
          <div className="panel">
            <span className="panel__label"><IconCpu /> {UI.labels.model}</span>
            {models.length > 0 ? (
              <select
                id="model"
                aria-label={UI.labels.model}
                className="panel__input field"
                value={models.includes(model) ? model : models[0]}
                onChange={(e) => setModel(e.target.value)}
              >
                {models.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            ) : (
              <input
                id="model"
                aria-label={UI.labels.model}
                className="panel__input field"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder={modelsLoading ? UI.placeholders.modelsLoading : UI.placeholders.modelsMissing}
              />
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (~70%) — output */}
        <div className="app__col app__col--right">
          {resumeProfile && <ProfileCard profile={resumeProfile} />}
          <div className="panel panel--output">
            <span className="panel__label"><IconSparkles /> {UI.labels.output}</span>
            {error && (
              <div className="banner banner--error" role="alert">
                <span style={{ flex: 1 }}>{error}</span>
                <button
                  className="banner__close"
                  aria-label="Dismiss error"
                  onClick={() => setError(null)}
                >×</button>
              </div>
            )}
            <section className="results">
              {loading && (
                <>
                  <div className="banner">
                    <Spinner /> <span>{UI.status.scraping}</span>
                  </div>
                  <SkeletonCard />
                  <SkeletonCard />
                </>
              )}
              {!loading && results.length === 0 && !error && (
                <div className="results__hint">
                  <p style={{ margin: 0 }}>
                    Paste one or more job URLs on the left and click{" "}
                    <strong>{UI.cta.analyze}</strong>.
                  </p>
                  {resumeSource ? (
                    <p className="muted" style={{ margin: "8px 0 0", fontSize: 12.5 }}>
                      Resume:{" "}
                      <span className="mono">{resumeSource}</span>
                    </p>
                  ) : (
                    <p className="muted" style={{ margin: "8px 0 0", fontSize: 12.5 }}>
                      No resume yet — upload one in the top-left to get started.
                    </p>
                  )}
                </div>
              )}
              {results.map((r) => (
                <JobCard key={r.url} item={r} />
              ))}
            </section>
          </div>
        </div>
      </section>

      <footer className="app__footer" role="contentinfo">
        <div className="app__footer-row">
          <span>{FOOTER.copyright(new Date().getFullYear())}</span>
          <span className="app__footer-dot" aria-hidden>·</span>
          <span className="muted">{FOOTER.builtWith}</span>
        </div>
        <div className="app__footer-row app__footer-row--dev">
          <span className="muted">Made by</span>
          <span className="app__footer-dev">{FOOTER.developer.name}</span>
          <span className="muted">— {FOOTER.developer.tagline}</span>
          <span className="app__footer-dot" aria-hidden>·</span>
          <a
            href={FOOTER.developer.github}
            target="_blank"
            rel="noreferrer noopener"
            className="app__footer-social"
            aria-label={`${FOOTER.developer.name} on GitHub`}
          >
            <IconGitHub /> GitHub
          </a>
          <a
            href={FOOTER.developer.linkedin}
            target="_blank"
            rel="noreferrer noopener"
            className="app__footer-social"
            aria-label={`${FOOTER.developer.name} on LinkedIn`}
          >
            <IconLinkedIn /> LinkedIn
          </a>
        </div>
      </footer>

      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="skeleton" aria-hidden>
      <div className="skeleton__line skeleton__line--lg" />
      <div className="skeleton__line skeleton__line--md" />
      <div className="skeleton__block" />
    </div>
  );
}

/* --- inline icons (no extra deps) --- */
function IconLink() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor" aria-hidden>
      <path d="M8.5 11.5a3.5 3.5 0 0 1 0-5l2-2a3.5 3.5 0 0 1 5 5l-1 1-1.4-1.4 1-1a1.5 1.5 0 0 0-2.1-2.1l-2 2a1.5 1.5 0 0 0 0 2.1l.4.4-1.4 1.4-.5-.4Zm3-3a3.5 3.5 0 0 1 0 5l-2 2a3.5 3.5 0 1 1-5-5l1-1 1.4 1.4-1 1a1.5 1.5 0 0 0 2.1 2.1l2-2a1.5 1.5 0 0 0 0-2.1l-.4-.4 1.4-1.4.5.4Z"/>
    </svg>
  );
}
function IconCpu() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <rect x="5" y="5" width="10" height="10" rx="2" />
      <rect x="8" y="8" width="4" height="4" rx="0.5" fill="currentColor" stroke="none"/>
      <path d="M8 3v2M12 3v2M8 15v2M12 15v2M3 8h2M3 12h2M15 8h2M15 12h2" strokeLinecap="round"/>
    </svg>
  );
}
function IconSparkles() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor" aria-hidden>
      <path d="M10 2 11.3 6.7 16 8l-4.7 1.3L10 14 8.7 9.3 4 8l4.7-1.3L10 2ZM15 13l.7 2.3L18 16l-2.3.7L15 19l-.7-2.3L12 16l2.3-.7L15 13Z"/>
    </svg>
  );
}
function IconPlay() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden>
      <path d="M6 4.5v11l9-5.5-9-5.5Z"/>
    </svg>
  );
}
function Spinner() {
  return (
    <span className="spinner" aria-hidden>
      <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2">
        <circle cx="10" cy="10" r="7" strokeOpacity="0.25" />
        <path d="M17 10a7 7 0 0 0-7-7" strokeLinecap="round" />
      </svg>
    </span>
  );
}
function IconGitHub() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden>
      <path d="M12 .5C5.65.5.5 5.66.5 12.02c0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55v-2.1c-3.2.7-3.87-1.36-3.87-1.36-.52-1.34-1.27-1.69-1.27-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.02 1.76 2.68 1.25 3.34.96.1-.74.4-1.25.72-1.54-2.55-.29-5.24-1.28-5.24-5.7 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.78 0c2.21-1.49 3.18-1.18 3.18-1.18.62 1.58.23 2.75.12 3.04.73.81 1.18 1.83 1.18 3.09 0 4.43-2.69 5.4-5.26 5.69.41.36.78 1.06.78 2.14v3.17c0 .31.21.66.79.55A11.52 11.52 0 0 0 23.5 12.02C23.5 5.66 18.35.5 12 .5Z"/>
    </svg>
  );
}
function IconLinkedIn() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden>
      <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12Zm1.78 13.02H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.72v20.56C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.72V1.72C24 .77 23.2 0 22.22 0Z"/>
    </svg>
  );
}
