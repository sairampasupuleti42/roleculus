import { useCallback, useEffect, useRef, useState } from "react";

export type ToastKind = "success" | "error" | "info";
export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  message?: string;
}

/**
 * Minimal toast hook — no external deps, no context.
 * `push({...})` queues a toast; auto-dismissed after 4.5s (errors 7s).
 */
export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const push = useCallback(
    (t: Omit<Toast, "id">) => {
      const id = idRef.current++;
      setToasts((cur) => [...cur, { ...t, id }]);
      const ttl = t.kind === "error" ? 7000 : 4500;
      window.setTimeout(() => dismiss(id), ttl);
      return id;
    },
    [dismiss],
  );

  return { toasts, push, dismiss };
}

const ICONS: Record<ToastKind, JSX.Element> = {
  success: (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor" aria-hidden>
      <path d="M10 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm-1-6.6 5.3-5.3 1.4 1.4-6.7 6.7-3.7-3.7 1.4-1.4 2.3 2.3Z" />
    </svg>
  ),
  error: (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor" aria-hidden>
      <path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm-1 4h2v6H9V6Zm0 7.5h2v2H9v-2Z" />
    </svg>
  ),
  info: (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor" aria-hidden>
      <path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm-1 4h2v2H9V6Zm0 3.5h2V14H9V9.5Z" />
    </svg>
  ),
};

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}) {
  return (
    <div className="toast-stack" role="region" aria-label="Notifications" aria-live="polite">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onDismiss={() => onDismiss(t.id)} />
      ))}
    </div>
  );
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    // Trigger enter animation by mounting; nothing to do here.
  }, []);
  const close = () => {
    setLeaving(true);
    window.setTimeout(onDismiss, 180);
  };
  return (
    <div
      className={`toast toast--${toast.kind}${leaving ? " toast--leaving" : ""}`}
      role={toast.kind === "error" ? "alert" : "status"}
    >
      <span className="toast__icon" aria-hidden>{ICONS[toast.kind]}</span>
      <div className="toast__body">
        <div className="toast__title">{toast.title}</div>
        {toast.message && <div className="toast__msg">{toast.message}</div>}
      </div>
      <button className="toast__close" aria-label="Dismiss notification" onClick={close}>
        ×
      </button>
    </div>
  );
}
