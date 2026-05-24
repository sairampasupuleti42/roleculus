import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import AnalysisPanel from "./AnalysisPanel";
import { UI } from "../constants";
// Renders one job + its LLM analysis (or an error).
export default function JobCard({ item }) {
    if (item.error) {
        return (_jsxs("article", { className: "card card--error", children: [_jsx("h3", { children: "Scrape failed" }), _jsx("a", { href: item.url, target: "_blank", rel: "noreferrer", children: item.url }), _jsx("p", { children: item.error })] }));
    }
    const job = item.job;
    return (_jsxs("article", { className: "card", children: [_jsxs("header", { className: "card__header", children: [_jsxs("div", { style: { minWidth: 0 }, children: [_jsxs("h3", { className: "card__title", children: [job.title || "(untitled role)", _jsx("span", { className: "tag", children: job.source })] }), _jsxs("p", { className: "card__sub", children: [_jsx("strong", { style: { color: "var(--fg-soft)", fontWeight: 600 }, children: job.company || "Unknown company" }), job.location && (_jsxs(_Fragment, { children: [_jsx("span", { className: "card__sub-dot", children: "\u00B7" }), job.location] })), job.experience && (_jsxs(_Fragment, { children: [_jsx("span", { className: "card__sub-dot", children: "\u00B7" }), job.experience] }))] })] }), _jsx("a", { className: "card__link", href: item.url, target: "_blank", rel: "noreferrer", children: UI.cta.openExternal })] }), job.skills.length > 0 && (_jsx("div", { className: "chips", children: job.skills.map((s) => (_jsx("span", { className: "chip chip--neutral", children: s }, s))) })), _jsx(AnalysisPanel, { analysis: item.analysis }), _jsxs("details", { className: "card__desc", children: [_jsx("summary", { children: "Show scraped description" }), _jsx("pre", { children: job.description || "(empty)" })] })] }));
}
