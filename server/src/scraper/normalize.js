// Normalize a raw extraction into a stable JobPosting shape.
// Also parses a rough skill list out of the description.

const COMMON_SKILLS = [
  // languages
  "javascript", "typescript", "python", "java", "kotlin", "go", "rust", "c#", "c++", "ruby", "php", "scala", "swift",
  // frontend
  "react", "next.js", "vue", "angular", "svelte", "redux", "tailwind", "html", "css", "sass",
  // backend / data
  "node.js", "express", "nestjs", "django", "flask", "fastapi", "spring", "graphql", "rest",
  "postgresql", "mysql", "mongodb", "redis", "elasticsearch", "kafka", "rabbitmq",
  // cloud / devops
  "aws", "gcp", "azure", "docker", "kubernetes", "terraform", "ansible", "ci/cd", "jenkins", "github actions",
  // ai / ml
  "pytorch", "tensorflow", "scikit-learn", "pandas", "numpy", "langchain", "llm", "rag", "nlp",
  // testing
  "jest", "playwright", "cypress", "selenium", "junit", "pytest",
];

function parseSkills(text) {
  if (!text) return [];
  const lower = text.toLowerCase();
  const found = new Set();
  for (const skill of COMMON_SKILLS) {
    // word-ish boundary; allow . + # in skill names
    const re = new RegExp(`(^|[^a-z0-9+.#])${escapeRegex(skill)}([^a-z0-9+.#]|$)`, "i");
    if (re.test(lower)) found.add(skill);
  }
  return [...found];
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseExperience(text) {
  if (!text) return null;
  // Matches "3+ years", "2-5 years", "5 yrs"
  const m = text.match(/(\d+)\s*[-+to]{0,3}\s*(\d+)?\s*(?:\+)?\s*(?:years?|yrs?)/i);
  if (!m) return null;
  return m[2] ? `${m[1]}–${m[2]} years` : `${m[1]}+ years`;
}

function clean(str) {
  if (!str) return "";
  return String(str).replace(/\s+/g, " ").trim();
}

export function normalizeJob(raw) {
  const description = clean(raw.description);
  const skillsFromText = parseSkills(`${raw.title || ""} ${description}`);
  const skills = Array.from(new Set([...(raw.skills || []), ...skillsFromText]));

  return {
    source: raw.source || "generic",
    url: raw.url,
    title: clean(raw.title) || null,
    company: clean(raw.company) || null,
    location: clean(raw.location) || null,
    experience: raw.experience || parseExperience(description),
    skills,
    description,
  };
}
