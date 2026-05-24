import type { Analysis } from "../types";

interface Props { analysis?: Analysis }

// Visualizes the LLM's structured response. Falls back gracefully if the model
// did not return the expected JSON shape.
export default function AnalysisPanel({ analysis }: Props) {
  if (!analysis) return null;

  if (analysis.error) {
    return <div className="banner banner--error">LLM error: {analysis.error}</div>;
  }

  if (analysis.raw && !analysis.match_score) {
    return (
      <div className="analysis">
        <h4>LLM (raw)</h4>
        <pre className="analysis__raw">{analysis.raw}</pre>
      </div>
    );
  }

  const score = typeof analysis.match_score === "number" ? analysis.match_score : 0;
  return (
    <div className="analysis">
      <div className="analysis__score">
        <ScoreRing value={score} />
        <p className="analysis__summary">{analysis.summary}</p>
      </div>

      <div className="analysis__grid">
        <SkillList title="Matched skills" items={analysis.matched_skills} positive />
        <SkillList title="Missing skills" items={analysis.missing_skills} />
      </div>

      {analysis.recommendations && analysis.recommendations.length > 0 && (
        <>
          <h4>Recommendations</h4>
          <ul className="analysis__recs">
            {analysis.recommendations.map((r, i) => <li key={i}>{r}</li>)}
          </ul>
        </>
      )}
    </div>
  );
}

function ScoreRing({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(100, value));
  const color = pct >= 75 ? "#16a34a" : pct >= 50 ? "#ca8a04" : "#dc2626";
  return (
    <div
      className="ring"
      style={{ background: `conic-gradient(${color} ${pct * 3.6}deg, #e5e7eb 0)` }}
      aria-label={`Match score ${pct}%`}
    >
      <div style={{ display: "grid", placeItems: "center", position: "relative", zIndex: 1 }}>
        <span className="ring__value">{pct}<small>%</small></span>
        <span className="ring__label">Match</span>
      </div>
    </div>
  );
}

function SkillList({
  title,
  items,
  positive,
}: { title: string; items?: string[]; positive?: boolean }) {
  if (!items || items.length === 0) return <div><h4>{title}</h4><p className="muted">—</p></div>;
  return (
    <div>
      <h4>{title}</h4>
      <div className="chips">
        {items.map((s) => (
          <span key={s} className={`chip ${positive ? "chip--good" : "chip--bad"}`}>{s}</span>
        ))}
      </div>
    </div>
  );
}
