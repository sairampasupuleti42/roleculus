// Lightweight client-side resume heuristics — derives a profile + ATS score
// from the parsed resume text returned by the server (no extra network calls).

export interface ResumeProfile {
  name: string;
  headline: string;
  email: string | null;
  phone: string | null;
  atsScore: number; // 0-100
  atsBreakdown: { label: string; gained: number; max: number }[];
}

const SECTION_PATTERNS: Record<string, RegExp> = {
  experience: /\b(work\s+experience|experience|employment|professional\s+experience)\b/i,
  education: /\beducation\b/i,
  skills: /\b(skills|technical\s+skills|core\s+competencies)\b/i,
  summary: /\b(summary|profile|objective|about)\b/i,
  projects: /\b(projects|portfolio)\b/i,
};

const ACTION_VERBS = [
  "led", "built", "designed", "developed", "implemented", "architected",
  "shipped", "launched", "improved", "optimized", "reduced", "increased",
  "owned", "managed", "delivered", "automated", "migrated", "scaled",
  "created", "drove", "spearheaded", "mentored", "refactored",
];

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE_RE = /(?:\+?\d[\d\s().-]{7,}\d)/;
const URL_RE = /(https?:\/\/\S+|www\.\S+|linkedin\.com\/\S+|github\.com\/\S+)/i;

/** Strip contact tokens (email/phone/urls) and pipe separators from a line. */
function stripContacts(line: string): string {
  return line
    .replace(EMAIL_RE, " ")
    .replace(URL_RE, " ")
    .replace(PHONE_RE, " ")
    .replace(/[|•·]/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** Pick a plausible display name from the top of the resume. */
function extractName(text: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const raw of lines.slice(0, 12)) {
    if (/^(resume|curriculum\s*vitae|cv)\b/i.test(raw)) continue;
    // Many PDFs put name + contact on one line — strip contacts first.
    const line = stripContacts(raw);
    if (!line) continue;
    const words = line.split(/\s+/);
    if (words.length < 2 || words.length > 6) continue;
    // Allow Title Case OR ALL CAPS; letters, spaces, ., ', -, no digits.
    if (!/^[A-Za-z][A-Za-z .'’-]+$/.test(line)) continue;
    if (line.length > 70) continue;
    // Filter out section-header-looking lines (common single words: SUMMARY, OBJECTIVE).
    if (words.length === 1) continue;
    // Normalize ALL CAPS to Title Case for nicer display.
    const isAllCaps = line === line.toUpperCase();
    return isAllCaps
      ? line
          .toLowerCase()
          .replace(/\b([a-z])/g, (_, c) => c.toUpperCase())
      : line;
  }
  return "Candidate";
}

/** Best-effort headline / role under the name. */
function extractHeadline(text: string, name: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  // Locate the line that yielded the name (case-insensitive contains).
  const lowerName = name.toLowerCase();
  let nameIdx = lines.findIndex((l) =>
    stripContacts(l).toLowerCase() === lowerName ||
    l.toLowerCase().includes(lowerName),
  );
  if (nameIdx < 0) nameIdx = 0;
  const after = lines.slice(nameIdx + 1, nameIdx + 8);
  for (const raw of after) {
    const line = stripContacts(raw);
    if (!line) continue;
    if (line.length < 4 || line.length > 110) continue;
    // Skip lines that are clearly contact-only.
    if (/^[\d\s+().-]+$/.test(line)) continue;
    // Skip ALL CAPS section headers shorter than ~22 chars.
    if (line === line.toUpperCase() && line.length < 22) continue;
    return line;
  }
  return "Resume analyzed";
}

/** Compute the ATS-friendliness score with a transparent breakdown. */
export function analyzeResume(text: string): ResumeProfile {
  const safe = text || "";
  const lower = safe.toLowerCase();
  const wordCount = safe.split(/\s+/).filter(Boolean).length;

  const breakdown: { label: string; gained: number; max: number }[] = [];
  const score = (label: string, gained: number, max: number) => {
    breakdown.push({ label, gained, max });
    return gained;
  };

  const email = safe.match(EMAIL_RE)?.[0] ?? null;
  const phone = safe.match(PHONE_RE)?.[0]?.trim() ?? null;

  let total = 0;
  total += score("Contact email", email ? 10 : 0, 10);
  total += score("Phone number", phone ? 10 : 0, 10);
  total += score("Experience section", SECTION_PATTERNS.experience.test(safe) ? 15 : 0, 15);
  total += score("Education section", SECTION_PATTERNS.education.test(safe) ? 10 : 0, 10);
  total += score("Skills section", SECTION_PATTERNS.skills.test(safe) ? 10 : 0, 10);
  total += score(
    "Summary / Projects",
    SECTION_PATTERNS.summary.test(safe) || SECTION_PATTERNS.projects.test(safe) ? 5 : 0,
    5,
  );

  const verbHits = ACTION_VERBS.filter((v) => new RegExp(`\\b${v}\\b`, "i").test(lower)).length;
  total += score("Action verbs", Math.min(10, verbHits * 2), 10);

  const quantHits = (safe.match(/\b\d+(\.\d+)?\s*(%|x|k|m|b|years?|months?)\b/gi) || []).length;
  total += score("Quantified results", Math.min(10, quantHits * 2), 10);

  const lengthOK = wordCount >= 200 && wordCount <= 2000;
  total += score("Healthy length", lengthOK ? 10 : wordCount >= 120 ? 5 : 0, 10);

  const bulletHits = (safe.match(/(^|\n)\s*[•·\-\*]\s+/g) || []).length;
  total += score("Bullet formatting", bulletHits >= 5 ? 5 : bulletHits > 0 ? 3 : 0, 5);

  const linksHit = /(linkedin\.com|github\.com)/i.test(safe);
  total += score("Online profile links", linksHit ? 5 : 0, 5);

  const atsScore = Math.max(0, Math.min(100, Math.round(total)));
  const name = extractName(safe);
  const headline = extractHeadline(safe, name);

  if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV) {
    /* eslint-disable no-console */
    console.groupCollapsed("[resumeAnalyzer] extraction");
    console.log("first 600 chars:", safe.slice(0, 600));
    console.log("first 10 lines:", safe.split(/\r?\n/).slice(0, 10));
    console.log("derived:", { name, headline, email, phone, atsScore });
    console.table(breakdown);
    console.groupEnd();
    /* eslint-enable no-console */
  }

  return { name, headline, email, phone, atsScore, atsBreakdown: breakdown };
}
