// Shared types between client components.

export interface JobPosting {
  source: string;
  url: string;
  title: string | null;
  company: string | null;
  location: string | null;
  experience: string | null;
  skills: string[];
  description: string;
}

export interface Analysis {
  match_score?: number;
  summary?: string;
  matched_skills?: string[];
  missing_skills?: string[];
  recommendations?: string[];
  // Fallbacks if the LLM returns something unexpected.
  raw?: string;
  error?: string;
}

export interface AnalyzeResultItem {
  url: string;
  job?: JobPosting;
  analysis?: Analysis;
  error?: string;
}

export interface AnalyzeResponse {
  results: AnalyzeResultItem[];
}
