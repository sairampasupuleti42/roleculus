// Heuristic structural parser for resume text.
// Produces a complete JSON breakdown:
//   profile: { name, headline, location, email, phone, links }
//   summary, competencies, skills, experience, education, certifications,
//   awards, projects, languages, other
// No LLM involved — pure pattern matching.

// ----- regexes ------------------------------------------------------------
const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE_RE = /(?:\+?\d[\d\s().-]{7,}\d)/;
const LINKEDIN_RE = /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/[^\s)]+/i;
const GITHUB_RE = /(?:https?:\/\/)?(?:www\.)?github\.com\/[^\s)]+/i;
const URL_RE = /https?:\/\/[^\s)]+/i;

const MONTH = "(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)";
const DATE_TOKEN = `(?:${MONTH}[''\\s.\\-/]*\\d{2,4}|\\d{4}|Present|Current|Now)`;
const DATE_RANGE_RE = new RegExp(
  `(${DATE_TOKEN})\\s*(?:to|–|—|-|\\u2013|\\u2014)\\s*(${DATE_TOKEN})`,
  "i",
);

// ----- section header definitions ----------------------------------------
const SECTION_DEFS = [
  { key: "summary",        patterns: [/^(profile\s+summary|professional\s+summary|summary|profile|objective|about\s+me)\b/i] },
  { key: "experience",     patterns: [/^(work\s+experience|professional\s+experience|employment(\s+history)?|experience|career\s+history)\b/i] },
  { key: "education",      patterns: [/^(education|academic(s|\s+background)?|qualifications)\b/i] },
  { key: "skills",         patterns: [/^(technical\s+skills|skills|technologies|tech\s+stack)\b/i] },
  { key: "competencies",   patterns: [/^(core\s+competenc(ies|y)|key\s+competenc(ies|y)|competencies)\b/i] },
  { key: "projects",       patterns: [/^(projects|notable\s+projects|portfolio|side\s+projects)\b/i] },
  { key: "certifications", patterns: [/^(certifications?|licenses?|courses?)\b/i] },
  { key: "awards",         patterns: [/^(awards?(\s*&\s*highlights?)?|honou?rs?|achievements?|highlights?)\b/i] },
  { key: "languages",      patterns: [/^(languages?)\b/i] },
  { key: "contact",        patterns: [/^(contact(\s+(info|details))?|reach\s+me)\b/i] },
];

function matchSection(line) {
  if (!line || line.length > 50) return null;
  for (const def of SECTION_DEFS) {
    if (def.patterns.some((p) => p.test(line))) return def.key;
  }
  return null;
}

// ----- letter-spacing decode ---------------------------------------------
// "S A I R A M   P A S U P U L E T I" -> "SAIRAM PASUPULETI"
function isLetterSpaced(line) {
  const tokens = line.split(/ /);
  const singles = tokens.filter((t) => t.length === 1 && /[A-Za-z]/.test(t));
  return singles.length >= 3 && singles.length / tokens.length >= 0.6;
}

function decodeLetterSpaced(line) {
  if (!isLetterSpaced(line)) return line;
  return line
    .replace(/ {2,}/g, "\u0001")
    .replace(/ /g, "")
    .replace(/\u0001/g, " ")
    .trim();
}

function normalize(raw) {
  return decodeLetterSpaced(raw.replace(/\s+$/g, "")).replace(/\s{2,}/g, " ").trim();
}

// ----- small helpers ------------------------------------------------------
function stripContacts(line) {
  return line
    .replace(EMAIL_RE, " ")
    .replace(URL_RE, " ")
    .replace(PHONE_RE, " ")
    .replace(/[|•·▪]/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function toTitleCase(s) {
  return s.toLowerCase().replace(/\b([a-z])/g, (_, c) => c.toUpperCase());
}

function stripBullet(s) {
  return s.replace(/^[\s•·▪▫\u2022\u2023\u25E6\u2043\-*]+\s*/, "").trim();
}

function isBulletLine(s) {
  return /^[\s]*[•·▪▫\u2022\u2023\u25E6\u2043]/.test(s);
}

const NAME_BLOCKLIST =
  /^(resume|curriculum\s*vitae|cv|contact|education|experience|skills|summary|profile|objective|projects?|certifications?|awards?|languages?|core\s+competenc|technical\s+skills|work\s+experience|professional\s+summary|bachelor|master|diploma|university|college|institute|key\s+competenc)/i;

function looksLikeName(line) {
  if (!line) return false;
  if (NAME_BLOCKLIST.test(line)) return false;
  if (/\d/.test(line)) return false;
  const words = line.split(/\s+/);
  if (words.length < 2 || words.length > 6) return false;
  if (line.length > 70) return false;
  if (!/^[A-Za-z][A-Za-z .'’-]+$/.test(line)) return false;
  return words.every((w) => /^[A-Z]/.test(w));
}

// ----- profile extraction -------------------------------------------------
function extractName(rawLines, decodedLines) {
  // Pass 1: prefer lines that were *originally* letter-spaced — those are
  // almost always the resume header (name in big letter-spaced typography).
  for (let i = 0; i < rawLines.length; i++) {
    if (!isLetterSpaced(rawLines[i])) continue;
    const decoded = decodedLines[i];
    const stripped = stripContacts(decoded);
    if (!stripped) continue;
    const candidate = toTitleCase(stripped);
    if (looksLikeName(candidate) && !matchSection(stripped)) return candidate;
  }
  // Pass 2: any plausible name-like line anywhere in the doc.
  for (const decoded of decodedLines) {
    const stripped = stripContacts(decoded);
    if (!stripped) continue;
    const isAllCaps = stripped === stripped.toUpperCase();
    const candidate = isAllCaps ? toTitleCase(stripped) : stripped;
    if (looksLikeName(candidate)) return candidate;
  }
  return "Candidate";
}

function extractHeadline(rawLines, decodedLines, name) {
  if (!name || name === "Candidate") return null;
  const lowerName = name.toLowerCase();
  // Prefer the headline that follows a letter-spaced name line.
  for (let i = 0; i < rawLines.length; i++) {
    if (!isLetterSpaced(rawLines[i])) continue;
    if (decodedLines[i].toLowerCase().includes(lowerName)) {
      const found = scanForHeadline(decodedLines.slice(i + 1, i + 10), lowerName);
      if (found) return found;
    }
  }
  // Fallback: search after any line containing the name.
  const idx = decodedLines.findIndex((l) => l.toLowerCase().includes(lowerName));
  const window = idx >= 0 ? decodedLines.slice(idx + 1, idx + 10) : decodedLines.slice(0, 10);
  return scanForHeadline(window, lowerName);
}

function scanForHeadline(window, lowerName) {
  for (const decoded of window) {
    const line = stripContacts(decoded);
    if (!line) continue;
    if (line.toLowerCase() === lowerName) continue;
    if (line.length < 4 || line.length > 140) continue;
    if (/^[\d\s+().-]+$/.test(line)) continue;
    if (NAME_BLOCKLIST.test(line)) continue;
    if (matchSection(line)) continue;
    if (!/[A-Za-z]/.test(line)) continue;
    return line;
  }
  return null;
}

function extractLocation(text) {
  // Match "City, State" or "City, Country" near the top.
  const head = text.split(/\n/).slice(0, 25).join("\n");
  const m = head.match(/\b([A-Z][a-zA-Z]+(?:\s[A-Z][a-zA-Z]+)?),\s*([A-Z][a-zA-Z]+(?:\s[A-Z][a-zA-Z]+)?)\b/);
  return m ? `${m[1]}, ${m[2]}` : null;
}

// ----- section tokenisers -------------------------------------------------
function tokenizeList(block) {
  return block
    .split(/[\n,;|•·▪\u2022\u2023\u25E6\u2043]+/)
    .map((s) => stripBullet(s))
    .filter((s) => s.length > 1 && s.length < 80);
}

function splitBulletItems(block) {
  // Split on bullet glyphs (preserves multi-line bullet text until the next bullet).
  const parts = block
    .split(/\n?\s*[•·▪▫\u2022\u2023\u25E6\u2043]\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length > 1) return parts.map((p) => p.replace(/\s+/g, " "));
  // Fall back: blank-line separated
  return block
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// ----- skills (with categories) ------------------------------------------
// Recognises tables of the form:
//   Frameworks Angular, React, ...
//   Languages JavaScript, TypeScript, ...
// where the category name is a short Title-Case run at the start of the line.
const KNOWN_CATEGORIES = [
  "Frameworks",
  "Programming Languages",
  "Languages",
  "UI Libraries & Tools",
  "Libraries",
  "Tools",
  "Architecture & Design",
  "Architecture",
  "System Analysis & Migration",
  "Testing Tools",
  "Testing",
  "Cloud & DevOps",
  "Cloud",
  "DevOps",
  "Version Control",
  "Performance & Optimization",
  "Collaboration & Methodologies",
  "Methodologies",
  "Databases",
  "Database",
];
const CATEGORY_RE = new RegExp(
  `^(${KNOWN_CATEGORIES.map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`,
  "i",
);

function parseSkillsBlock(block) {
  if (!block) return { categories: [], all: [] };
  // Pre-clean header noise like "Category Skills / Tools".
  const cleaned = block.replace(/^\s*category\s+skills?\s*\/?\s*tools?\s*$/gim, "");
  const lines = cleaned.split(/\n/).map((l) => l.trim()).filter(Boolean);

  const categories = [];
  let current = null;
  for (const line of lines) {
    const m = line.match(CATEGORY_RE);
    if (m) {
      const name = m[1];
      const rest = line.slice(m[0].length).trim();
      current = { name, items: rest ? tokenizeList(rest) : [] };
      categories.push(current);
    } else if (current) {
      // continuation line for the previous category
      current.items.push(...tokenizeList(line));
    } else {
      // No category yet — treat as flat skills.
      categories.push({ name: "General", items: tokenizeList(line) });
      current = categories[categories.length - 1];
    }
  }

  // De-dupe items per category.
  for (const c of categories) {
    c.items = [...new Set(c.items.map((s) => s.trim()).filter(Boolean))];
  }

  const all = [...new Set(categories.flatMap((c) => c.items))];
  return { categories: categories.filter((c) => c.items.length), all };
}

// ----- experience entries -------------------------------------------------
// Heuristic: a line that contains " | " AND a date range starts a new entry.
// Subsequent lines become accomplishments (bullets) until the next entry header.
function parseExperienceBlock(block) {
  if (!block) return [];
  const lines = block.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const entries = [];
  let current = null;

  const flushBullet = (text) => {
    if (!current) return;
    if (!current._buf) current._buf = "";
    current._buf += (current._buf ? " " : "") + text;
  };
  const commitBuf = () => {
    if (current && current._buf) {
      current.bullets.push(current._buf.trim());
      current._buf = "";
    }
  };

  for (const line of lines) {
    if (/^significant\s+accomplishments\s*:?$/i.test(line)) {
      commitBuf();
      continue;
    }

    const isHeader = / \| /.test(line) || (DATE_RANGE_RE.test(line) && line.length < 160);
    if (isHeader) {
      commitBuf();
      current = parseExperienceHeader(line);
      entries.push(current);
      continue;
    }

    if (isBulletLine(line)) {
      commitBuf();
      flushBullet(stripBullet(line));
    } else if (current) {
      // Continuation of previous bullet
      flushBullet(line);
    }
  }
  commitBuf();

  // Clean internal scratch field.
  return entries.map(({ _buf, ...rest }) => rest);
}

function parseExperienceHeader(line) {
  const entry = {
    title: null,
    company: null,
    location: null,
    startDate: null,
    endDate: null,
    current: false,
    bullets: [],
  };

  // Date range first — remove it from the line for cleaner splitting.
  let working = line;
  const dm = working.match(DATE_RANGE_RE);
  if (dm) {
    entry.startDate = dm[1].trim();
    entry.endDate = dm[2].trim();
    entry.current = /present|current|now/i.test(entry.endDate);
    working = (working.slice(0, dm.index) + working.slice(dm.index + dm[0].length)).trim();
  }

  // Trim trailing punctuation left after stripping the date.
  working = working.replace(/[\s,;:|–—-]+$/, "").trim();

  // Title | Company, Location  -OR-  Title @ Company, Location
  const pipeSplit = working.split(/\s+\|\s+|\s+@\s+/);
  if (pipeSplit.length >= 2) {
    entry.title = pipeSplit[0].trim() || null;
    const rest = pipeSplit.slice(1).join(" | ").trim();
    const parts = rest.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length === 1) {
      entry.company = parts[0];
    } else if (parts.length >= 2) {
      entry.company = parts[0];
      entry.location = parts.slice(1).join(", ");
    }
  } else {
    // No clear delimiter — best effort.
    entry.title = working || null;
  }
  return entry;
}

// ----- education entries --------------------------------------------------
function parseEducationBlock(block) {
  if (!block) return [];
  const lines = block.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const entries = [];
  let current = null;

  const isYear = (s) => /^(19|20)\d{2}(\s*[-–to ]+\s*(19|20)\d{2})?$/i.test(s);

  for (const line of lines) {
    if (isYear(line)) {
      if (current) entries.push(current);
      current = { degree: null, institution: null, year: line, location: null };
      continue;
    }
    if (isBulletLine(line)) {
      if (!current) current = { degree: null, institution: null, year: null, location: null };
      const t = stripBullet(line);
      if (!current.degree) current.degree = t;
      else if (!current.institution) current.institution = t;
      continue;
    }
    if (!current) current = { degree: null, institution: null, year: null, location: null };
    if (!current.degree) current.degree = line;
    else if (!current.institution) current.institution = line.replace(/,\s*$/, "");
    else if (!current.location) current.location = line.replace(/,\s*$/, "");
    else current.institution += " " + line;
  }
  if (current) entries.push(current);

  // Drop empty shells.
  return entries.filter((e) => e.degree || e.institution || e.year);
}

// ----- top-level entry point ---------------------------------------------
export function parseResume(text) {
  const safe = (text || "").replace(/\r/g, "").trim();
  const rawLines = safe.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const lines = rawLines.map(normalize);

  // Profile
  const name = extractName(rawLines, lines);
  const headline = extractHeadline(rawLines, lines, name);
  const location = extractLocation(rawLines.join("\n"));
  const email = safe.match(EMAIL_RE)?.[0] ?? null;
  const phone = safe.match(PHONE_RE)?.[0]?.trim() ?? null;
  const linkedin = safe.match(LINKEDIN_RE)?.[0] ?? null;
  const github = safe.match(GITHUB_RE)?.[0] ?? null;
  const otherLinks = (safe.match(/https?:\/\/\S+/gi) ?? [])
    .filter((u) => !/linkedin\.com|github\.com/i.test(u));

  // Bucket lines by section
  const buckets = { _header: [] };
  let current = "_header";
  for (const line of lines) {
    const sec = matchSection(line);
    if (sec) {
      current = sec;
      if (!buckets[current]) buckets[current] = [];
      continue;
    }
    buckets[current].push(line);
  }
  const blockOf = (k) => (buckets[k] || []).join("\n").trim();

  const skillsParsed = parseSkillsBlock(blockOf("skills"));

  return {
    profile: {
      name,
      headline,
      location,
      email,
      phone,
      links: { linkedin, github, others: otherLinks },
    },
    summary: blockOf("summary") || null,
    competencies: tokenizeList(blockOf("competencies")),
    skills: skillsParsed.all,
    skillCategories: skillsParsed.categories,
    experience: parseExperienceBlock(blockOf("experience")),
    education: parseEducationBlock(blockOf("education")),
    certifications: splitBulletItems(blockOf("certifications")),
    awards: splitBulletItems(blockOf("awards")),
    projects: splitBulletItems(blockOf("projects")),
    languages: tokenizeList(blockOf("languages")),
  };
}
