import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { BRAND } from "../constants";
/**
 * Inline Roleculus wordmark + eye mark.
 *
 * Rendered as SVG so it scales crisply on retina/zoom and respects the
 * current theme colors via CSS variables. Uses Roboto if loaded.
 */
export default function Logo({ height = 36 }) {
    return (_jsxs("svg", { role: "img", "aria-label": BRAND.name, viewBox: "0 0 240 56", height: height, style: { display: "block", width: "auto" }, children: [_jsx("defs", { children: _jsxs("linearGradient", { id: "rc-grad", x1: "0", y1: "0", x2: "1", y2: "1", children: [_jsx("stop", { offset: "0%", stopColor: "var(--primary-2, #2563eb)" }), _jsx("stop", { offset: "100%", stopColor: "var(--primary, #1d4ed8)" })] }) }), _jsx("rect", { x: "2", y: "6", width: "44", height: "44", rx: "12", fill: "url(#rc-grad)" }), _jsx("circle", { cx: "21", cy: "25", r: "9", fill: "none", stroke: "#fff", strokeWidth: "2.6" }), _jsx("path", { d: "M15.5 21.5 A6 6 0 0 1 20 19", fill: "none", stroke: "#fff", strokeOpacity: "0.7", strokeWidth: "1.6", strokeLinecap: "round" }), _jsx("line", { x1: "28", y1: "32", x2: "36", y2: "40", stroke: "#fff", strokeWidth: "3.2", strokeLinecap: "round" }), _jsxs("text", { x: "58", y: "37", fill: "var(--primary, #37498C)", fontFamily: '"Roboto", system-ui, -apple-system, "Segoe UI", sans-serif', fontWeight: "900", fontSize: "26", letterSpacing: "-0.4", children: [BRAND.wordmark.head, _jsx("tspan", { fill: "var(--primary, #37498C)", children: BRAND.wordmark.tail })] })] }));
}
