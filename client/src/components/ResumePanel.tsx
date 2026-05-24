import { useCallback, useRef, useState } from "react";
import { uploadResume } from "../api/client";
import { UI } from "../constants";

interface Props {
  /** Current resume filename on the server, if any. (Not displayed; parent shows it.) */
  source: string;
  onUploaded: (info: { source: string; chars: number }) => void;
  /** Optional: surface upload errors as toasts via parent. */
  onError?: (message: string) => void;
}

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

/**
 * Resume upload control with drag-and-drop + click-to-browse.
 * No preview, no info card; the parent surfaces success/error via toasts.
 */
export default function ResumePanel({ source, onUploaded, onError }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  // Track nested dragenter/dragleave so the highlight doesn't flicker.
  const dragDepth = useRef(0);

  const doUpload = useCallback(
    async (f: File) => {
      if (!isPdf(f)) {
        setError(UI.errors.pdfOnly);
        onError?.(UI.errors.pdfOnly);
        return;
      }
      setError(null);
      setBusy(true);
      try {
        const info = await uploadResume(f);
        onUploaded(info);
      } catch (err) {
        const msg = (err as Error).message;
        setError(msg);
        onError?.(msg);
      } finally {
        setBusy(false);
      }
    },
    [onUploaded, onError],
  );

  const onPick = () => fileRef.current?.click();

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (f) await doUpload(f);
  };

  const onDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepth.current += 1;
    if (e.dataTransfer.types.includes("Files")) setDragOver(true);
  };
  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  };
  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragOver(false);
  };
  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    dragDepth.current = 0;
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) await doUpload(f);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onPick();
    }
  };

  return (
    <div className="panel resume-panel" style={{ padding: 0 }}>
      <div
        className={`dropzone${dragOver ? " dropzone--over" : ""}${busy ? " dropzone--busy" : ""}`}
        onClick={onPick}
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onKeyDown={onKeyDown}
        role="button"
        tabIndex={0}
        aria-label={UI.cta.uploadResume}
        aria-busy={busy}
      >
        <div className="dropzone__main">
          <svg className="dropzone__icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden>
            <path
              fill="currentColor"
              d="M12 3a1 1 0 0 1 .7.3l4 4a1 1 0 1 1-1.4 1.4L13 6.4V15a1 1 0 1 1-2 0V6.4L8.7 8.7a1 1 0 1 1-1.4-1.4l4-4A1 1 0 0 1 12 3Zm-7 13a1 1 0 0 1 1 1v2h12v-2a1 1 0 1 1 2 0v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z"
            />
          </svg>
          <div className="dropzone__text">
            <div className="dropzone__title">
              {busy
                ? UI.cta.uploading
                : dragOver
                  ? UI.labels.dropzoneRelease
                  : source
                    ? source
                    : UI.labels.dropzone}
            </div>
            <div className="dropzone__hint">
              {busy ? "Parsing your PDF…" : UI.labels.dropzoneHint}
            </div>
          </div>
        </div>
        <button
          type="button"
          className="btn btn--primary dropzone__btn"
          onClick={(e) => {
            e.stopPropagation();
            onPick();
          }}
          disabled={busy}
        >
          {busy ? UI.cta.uploading : UI.cta.uploadResume}
        </button>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="application/pdf,.pdf"
        style={{ display: "none" }}
        onChange={onChange}
      />

      {error && (
        <div className="banner banner--error" style={{ margin: "8px 12px 12px" }}>
          {error}
        </div>
      )}
    </div>
  );
}
