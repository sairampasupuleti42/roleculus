import { useRef, useState, type KeyboardEvent, type ClipboardEvent } from "react";

interface UrlTagsInputProps {
  value: string[];
  onChange: (urls: string[]) => void;
  placeholder?: string;
  id?: string;
  ariaLabel?: string;
}

// Splits arbitrary pasted/typed text into individual URL tokens.
function tokenize(input: string): string[] {
  return input
    .split(/[\s,;\n\r\t]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Tag-style multi-URL input. Tokens are committed on Enter, comma, space, or paste. */
export default function UrlTagsInput({
  value,
  onChange,
  placeholder,
  id,
  ariaLabel = "Job posting URLs",
}: UrlTagsInputProps) {
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const commit = (extra?: string) => {
    const merged = extra !== undefined ? `${draft} ${extra}` : draft;
    const tokens = tokenize(merged);
    if (tokens.length === 0) return;
    const next = [...value];
    for (const t of tokens) if (!next.includes(t)) next.push(t);
    onChange(next);
    setDraft("");
  };

  const removeAt = (i: number) => {
    const next = value.filter((_, idx) => idx !== i);
    onChange(next);
    inputRef.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === "," || e.key === "Tab") {
      if (draft.trim()) {
        e.preventDefault();
        commit();
      }
    } else if (e.key === "Backspace" && draft === "" && value.length > 0) {
      e.preventDefault();
      removeAt(value.length - 1);
    }
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text");
    if (/[\s,;\n]/.test(pasted)) {
      e.preventDefault();
      commit(pasted);
    }
  };

  return (
    <div
      className="tags"
      onClick={() => inputRef.current?.focus()}
      role="group"
      aria-label={ariaLabel}
    >
      {value.map((url, i) => (
        <span key={`${url}-${i}`} className="tags__chip" title={url}>
          <span className="tags__chip-text">{url}</span>
          <button
            type="button"
            className="tags__chip-x"
            aria-label={`Remove ${url}`}
            onClick={(ev) => {
              ev.stopPropagation();
              removeAt(i);
            }}
          >
            ×
          </button>
        </span>
      ))}
      <input
        ref={inputRef}
        id={id}
        type="url"
        className="tags__input"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onBlur={() => draft.trim() && commit()}
        placeholder={value.length === 0 ? placeholder : "Add another URL…"}
        spellCheck={false}
        autoComplete="off"
      />
    </div>
  );
}
