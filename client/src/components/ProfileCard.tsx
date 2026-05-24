import type { ResumeProfile } from "../utils/resumeAnalyzer";

interface ProfileCardProps {
  profile: ResumeProfile;
}

/**
 * Conic-gradient ring meter for the ATS score (matches AnalysisPanel ScoreRing).
 */
function AtsRing({ score }: { score: number }) {
  const pct = Math.max(0, Math.min(100, score));
  const color = pct >= 75 ? "#16a34a" : pct >= 50 ? "#ca8a04" : "#dc2626";
  return (
    <div
      className="ring"
      style={{ background: `conic-gradient(${color} ${pct * 3.6}deg, #e5e7eb 0)` }}
      aria-label={`ATS score ${pct} out of 100`}
    >
      <div style={{ display: "grid", placeItems: "center", position: "relative", zIndex: 1 }}>
        <span className="ring__value">{pct}<small>/100</small></span>
        <span className="ring__label">ATS</span>
      </div>
    </div>
  );
}

/** Compact user profile card. Hidden until resume data is analyzed. */
export default function ProfileCard({ profile }: ProfileCardProps) {
  const { name, headline, atsScore } = profile;
  const initials =
    name
      .split(/\s+/)
      .map((p) => p[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?";

  return (
    <div className="profile-card" role="region" aria-label="User profile">
      <div className="profile-card__avatar" aria-hidden>{initials}</div>
      <div className="profile-card__body">
        <div className="profile-card__name">{name}</div>
        <div className="profile-card__role">{headline}</div>
        <div className="profile-card__meta">
          {profile.email && <span className="profile-card__chip">{profile.email}</span>}
          {profile.phone && <span className="profile-card__chip">{profile.phone}</span>}
        </div>
      </div>
      <AtsRing score={atsScore} />
    </div>
  );
}
