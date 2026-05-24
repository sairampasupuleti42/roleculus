import { jsxs as _jsxs, jsx as _jsx, Fragment as _Fragment } from "react/jsx-runtime";
// Visualizes the LLM's structured response. Falls back gracefully if the model
// did not return the expected JSON shape.
export default function AnalysisPanel({ analysis }) {
    if (!analysis)
        return null;
    if (analysis.error) {
        return _jsxs("div", { className: "banner banner--error", children: ["LLM error: ", analysis.error] });
    }
    if (analysis.raw && !analysis.match_score) {
        return (_jsxs("div", { className: "analysis", children: [_jsx("h4", { children: "LLM (raw)" }), _jsx("pre", { className: "analysis__raw", children: analysis.raw })] }));
    }
    const score = typeof analysis.match_score === "number" ? analysis.match_score : 0;
    return (_jsxs("div", { className: "analysis", children: [_jsxs("div", { className: "analysis__score", children: [_jsx(ScoreRing, { value: score }), _jsx("p", { className: "analysis__summary", children: analysis.summary })] }), _jsxs("div", { className: "analysis__grid", children: [_jsx(SkillList, { title: "Matched skills", items: analysis.matched_skills, positive: true }), _jsx(SkillList, { title: "Missing skills", items: analysis.missing_skills })] }), analysis.recommendations && analysis.recommendations.length > 0 && (_jsxs(_Fragment, { children: [_jsx("h4", { children: "Recommendations" }), _jsx("ul", { className: "analysis__recs", children: analysis.recommendations.map((r, i) => _jsx("li", { children: r }, i)) })] }))] }));
}
function ScoreRing({ value }) {
    const pct = Math.max(0, Math.min(100, value));
    const color = pct >= 75 ? "#16a34a" : pct >= 50 ? "#ca8a04" : "#dc2626";
    return (_jsx("div", { className: "ring", style: { background: `conic-gradient(${color} ${pct * 3.6}deg, #e5e7eb 0)` }, "aria-label": `Match score ${pct}%`, children: _jsxs("div", { style: { display: "grid", placeItems: "center", position: "relative", zIndex: 1 }, children: [_jsxs("span", { className: "ring__value", children: [pct, _jsx("small", { children: "%" })] }), _jsx("span", { className: "ring__label", children: "Match" })] }) }));
}
function SkillList({ title, items, positive, }) {
    if (!items || items.length === 0)
        return _jsxs("div", { children: [_jsx("h4", { children: title }), _jsx("p", { className: "muted", children: "\u2014" })] });
    return (_jsxs("div", { children: [_jsx("h4", { children: title }), _jsx("div", { className: "chips", children: items.map((s) => (_jsx("span", { className: `chip ${positive ? "chip--good" : "chip--bad"}`, children: s }, s))) })] }));
}
