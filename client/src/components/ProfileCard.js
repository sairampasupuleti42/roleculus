import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * Conic-gradient ring meter for the ATS score (matches AnalysisPanel ScoreRing).
 */
function AtsRing({ score }) {
    const pct = Math.max(0, Math.min(100, score));
    const color = pct >= 75 ? "#16a34a" : pct >= 50 ? "#ca8a04" : "#dc2626";
    return (_jsx("div", { className: "ring", style: { background: `conic-gradient(${color} ${pct * 3.6}deg, #e5e7eb 0)` }, "aria-label": `ATS score ${pct} out of 100`, children: _jsxs("div", { style: { display: "grid", placeItems: "center", position: "relative", zIndex: 1 }, children: [_jsxs("span", { className: "ring__value", children: [pct, _jsx("small", { children: "/100" })] }), _jsx("span", { className: "ring__label", children: "ATS" })] }) }));
}
/** Compact user profile card. Hidden until resume data is analyzed. */
export default function ProfileCard({ profile }) {
    const { name, headline, atsScore } = profile;
    const initials = name
        .split(/\s+/)
        .map((p) => p[0])
        .filter(Boolean)
        .slice(0, 2)
        .join("")
        .toUpperCase() || "?";
    return (_jsxs("div", { className: "profile-card", role: "region", "aria-label": "User profile", children: [_jsx("div", { className: "profile-card__avatar", "aria-hidden": true, children: initials }), _jsxs("div", { className: "profile-card__body", children: [_jsx("div", { className: "profile-card__name", children: name }), _jsx("div", { className: "profile-card__role", children: headline }), _jsxs("div", { className: "profile-card__meta", children: [profile.email && _jsx("span", { className: "profile-card__chip", children: profile.email }), profile.phone && _jsx("span", { className: "profile-card__chip", children: profile.phone })] })] }), _jsx(AtsRing, { score: atsScore })] }));
}
