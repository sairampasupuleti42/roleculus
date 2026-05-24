import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useRef, useState } from "react";
/**
 * Minimal toast hook — no external deps, no context.
 * `push({...})` queues a toast; auto-dismissed after 4.5s (errors 7s).
 */
export function useToasts() {
    const [toasts, setToasts] = useState([]);
    const idRef = useRef(1);
    const dismiss = useCallback((id) => {
        setToasts((t) => t.filter((x) => x.id !== id));
    }, []);
    const push = useCallback((t) => {
        const id = idRef.current++;
        setToasts((cur) => [...cur, { ...t, id }]);
        const ttl = t.kind === "error" ? 7000 : 4500;
        window.setTimeout(() => dismiss(id), ttl);
        return id;
    }, [dismiss]);
    return { toasts, push, dismiss };
}
const ICONS = {
    success: (_jsx("svg", { viewBox: "0 0 20 20", width: "18", height: "18", fill: "currentColor", "aria-hidden": true, children: _jsx("path", { d: "M10 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm-1-6.6 5.3-5.3 1.4 1.4-6.7 6.7-3.7-3.7 1.4-1.4 2.3 2.3Z" }) })),
    error: (_jsx("svg", { viewBox: "0 0 20 20", width: "18", height: "18", fill: "currentColor", "aria-hidden": true, children: _jsx("path", { d: "M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm-1 4h2v6H9V6Zm0 7.5h2v2H9v-2Z" }) })),
    info: (_jsx("svg", { viewBox: "0 0 20 20", width: "18", height: "18", fill: "currentColor", "aria-hidden": true, children: _jsx("path", { d: "M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm-1 4h2v2H9V6Zm0 3.5h2V14H9V9.5Z" }) })),
};
export function ToastStack({ toasts, onDismiss, }) {
    return (_jsx("div", { className: "toast-stack", role: "region", "aria-label": "Notifications", "aria-live": "polite", children: toasts.map((t) => (_jsx(ToastItem, { toast: t, onDismiss: () => onDismiss(t.id) }, t.id))) }));
}
function ToastItem({ toast, onDismiss }) {
    const [leaving, setLeaving] = useState(false);
    useEffect(() => {
        // Trigger enter animation by mounting; nothing to do here.
    }, []);
    const close = () => {
        setLeaving(true);
        window.setTimeout(onDismiss, 180);
    };
    return (_jsxs("div", { className: `toast toast--${toast.kind}${leaving ? " toast--leaving" : ""}`, role: toast.kind === "error" ? "alert" : "status", children: [_jsx("span", { className: "toast__icon", "aria-hidden": true, children: ICONS[toast.kind] }), _jsxs("div", { className: "toast__body", children: [_jsx("div", { className: "toast__title", children: toast.title }), toast.message && _jsx("div", { className: "toast__msg", children: toast.message })] }), _jsx("button", { className: "toast__close", "aria-label": "Dismiss notification", onClick: close, children: "\u00D7" })] }));
}
