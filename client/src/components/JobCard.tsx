import type { AnalyzeResultItem } from "../types";
import AnalysisPanel from "./AnalysisPanel";
import { UI } from "../constants";

interface Props { item: AnalyzeResultItem }

// Renders one job + its LLM analysis (or an error).
export default function JobCard({ item }: Props) {
  if (item.error) {
    return (
      <article className="card card--error">
        <h3>Scrape failed</h3>
        <a href={item.url} target="_blank" rel="noreferrer">{item.url}</a>
        <p>{item.error}</p>
      </article>
    );
  }

  const job = item.job!;
  return (
    <article className="card">
      <header className="card__header">
        <div style={{ minWidth: 0 }}>
          <h3 className="card__title">
            {job.title || "(untitled role)"}
            <span className="tag">{job.source}</span>
          </h3>
          <p className="card__sub">
            <strong style={{ color: "var(--fg-soft)", fontWeight: 600 }}>
              {job.company || "Unknown company"}
            </strong>
            {job.location && (<><span className="card__sub-dot">·</span>{job.location}</>)}
            {job.experience && (<><span className="card__sub-dot">·</span>{job.experience}</>)}
          </p>
        </div>
        <a className="card__link" href={item.url} target="_blank" rel="noreferrer">
          {UI.cta.openExternal}
        </a>
      </header>

      {job.skills.length > 0 && (
        <div className="chips">
          {job.skills.map((s) => (
            <span key={s} className="chip chip--neutral">{s}</span>
          ))}
        </div>
      )}

      <AnalysisPanel analysis={item.analysis} />

      <details className="card__desc">
        <summary>Show scraped description</summary>
        <pre>{job.description || "(empty)"}</pre>
      </details>
    </article>
  );
}
