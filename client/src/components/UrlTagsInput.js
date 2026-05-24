import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useRef, useState } from "react";
// Splits arbitrary pasted/typed text into individual URL tokens.
function tokenize(input) {
    return input
        .split(/[\s,;\n\r\t]+/)
        .map((s) => s.trim())
        .filter(Boolean);
}
/** Tag-style multi-URL input. Tokens are committed on Enter, comma, space, or paste. */
export default function UrlTagsInput({ value, onChange, placeholder, id, ariaLabel = "Job posting URLs", }) {
    const [draft, setDraft] = useState("");
    const inputRef = useRef(null);
    const commit = (extra) => {
        const merged = extra !== undefined ? `${draft} ${extra}` : draft;
        const tokens = tokenize(merged);
        if (tokens.length === 0)
            return;
        const next = [...value];
        for (const t of tokens)
            if (!next.includes(t))
                next.push(t);
        onChange(next);
        setDraft("");
    };
    const removeAt = (i) => {
        const next = value.filter((_, idx) => idx !== i);
        onChange(next);
        inputRef.current?.focus();
    };
    const onKeyDown = (e) => {
        if (e.key === "Enter" || e.key === "," || e.key === "Tab") {
            if (draft.trim()) {
                e.preventDefault();
                commit();
            }
        }
        else if (e.key === "Backspace" && draft === "" && value.length > 0) {
            e.preventDefault();
            removeAt(value.length - 1);
        }
    };
    const onPaste = (e) => {
        const pasted = e.clipboardData.getData("text");
        if (/[\s,;\n]/.test(pasted)) {
            e.preventDefault();
            commit(pasted);
        }
    };
    return (_jsxs("div", { className: "tags", onClick: () => inputRef.current?.focus(), role: "group", "aria-label": ariaLabel, children: [value.map((url, i) => (_jsxs("span", { className: "tags__chip", title: url, children: [_jsx("span", { className: "tags__chip-text", children: url }), _jsx("button", { type: "button", className: "tags__chip-x", "aria-label": `Remove ${url}`, onClick: (ev) => {
                            ev.stopPropagation();
                            removeAt(i);
                        }, children: "\u00D7" })] }, `${url}-${i}`))), _jsx("input", { ref: inputRef, id: id, type: "url", className: "tags__input", value: draft, onChange: (e) => setDraft(e.target.value), onKeyDown: onKeyDown, onPaste: onPaste, onBlur: () => draft.trim() && commit(), placeholder: value.length === 0 ? placeholder : "Add another URL…", spellCheck: false, autoComplete: "off" })] }));
}
