import { BRAND } from "../constants";

interface Props {
  /** CSS height; width auto-scales. */
  height?: number;
}

/**
 * Inline Roleculus wordmark + eye mark.
 *
 * Rendered as SVG so it scales crisply on retina/zoom and respects the
 * current theme colors via CSS variables. Uses Roboto if loaded.
 */
export default function Logo({ height = 36 }: Props) {
  return (
    <svg
      role="img"
      aria-label={BRAND.name}
      viewBox="0 0 240 56"
      height={height}
      style={{ display: "block", width: "auto" }}
    >
      <defs>
        <linearGradient id="rc-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--primary-2, #2563eb)" />
          <stop offset="100%" stopColor="var(--primary, #1d4ed8)" />
        </linearGradient>
      </defs>

      {/* Magnifier mark in a rounded tile */}
      <rect x="2" y="6" width="44" height="44" rx="12" fill="url(#rc-grad)" />
      {/* Lens */}
      <circle cx="21" cy="25" r="9" fill="none" stroke="#fff" strokeWidth="2.6" />
      {/* Lens highlight */}
      <path
        d="M15.5 21.5 A6 6 0 0 1 20 19"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.7"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Handle */}
      <line
        x1="28"
        y1="32"
        x2="36"
        y2="40"
        stroke="#fff"
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Wordmark */}
      <text
        x="58"
        y="37"
        fill="var(--primary, #37498C)"
        fontFamily='"Roboto", system-ui, -apple-system, "Segoe UI", sans-serif'
        fontWeight="900"
        fontSize="26"
        letterSpacing="-0.4"
      >
        {BRAND.wordmark.head}
        <tspan fill="var(--primary, #37498C)">{BRAND.wordmark.tail}</tspan>
      </text>
    </svg>
  );
}
