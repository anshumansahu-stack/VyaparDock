import { createContext } from 'react';

// Create the context container
export const ROMContext = createContext(null);

// ---------------------------------------------------------------------------
// Safe normalization for the expanded backend diagnostic payload:
// { scores: { cosine, coverage }, matched_skills, missing_skills,
//   matched_keywords, missing_keywords, summary_counts, job_title }
// ---------------------------------------------------------------------------

const DEFAULT_SUMMARY_COUNTS = { total_jd_skills: 0, matched_jd_skills: 0 };

const clampScore = (value) => {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  if (Number.isNaN(num) || num < 0) return 0;
  if (num > 100) return 100;
  return num;
};

const normalizeStringList = (value) => {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => typeof item === 'string');
};

const normalizeSummaryCounts = (value) => {
  if (!value || typeof value !== 'object') return { ...DEFAULT_SUMMARY_COUNTS };
  const total =
    typeof value.total_jd_skills === 'number' && Number.isFinite(value.total_jd_skills)
      ? Math.max(0, Math.floor(value.total_jd_skills))
      : 0;
  const matched =
    typeof value.matched_jd_skills === 'number' && Number.isFinite(value.matched_jd_skills)
      ? Math.max(0, Math.floor(value.matched_jd_skills))
      : 0;
  return { total_jd_skills: total, matched_jd_skills: matched };
};

const emptyDiagnostic = () => ({
  scores: { cosine: 0, coverage: 0 },
  matched_skills: [],
  missing_skills: [],
  matched_keywords: [],
  missing_keywords: [],
  summary_counts: { ...DEFAULT_SUMMARY_COUNTS },
  job_title: 'Target Role',
});

export const normalizeDiagnostic = (raw) => {
  if (!raw || typeof raw !== 'object') return emptyDiagnostic();

  const scores = raw.scores && typeof raw.scores === 'object' ? raw.scores : {};
  const jobTitle =
    typeof raw.job_title === 'string' && raw.job_title.trim() ? raw.job_title : 'Target Role';

  return {
    scores: {
      cosine: clampScore(scores.cosine),
      coverage: clampScore(scores.coverage),
    },
    matched_skills: normalizeStringList(raw.matched_skills),
    missing_skills: normalizeStringList(raw.missing_skills),
    matched_keywords: normalizeStringList(raw.matched_keywords),
    missing_keywords: normalizeStringList(raw.missing_keywords),
    summary_counts: normalizeSummaryCounts(raw.summary_counts),
    job_title: jobTitle,
  };
};

// ---------------------------------------------------------------------------
// sessionStorage persistence (key: karman_results)
// ---------------------------------------------------------------------------

export const persistResults = (results) => {
  try {
    sessionStorage.setItem('karman_results', JSON.stringify(results));
  } catch (error) {
    // sessionStorage can be unavailable (private mode / SSR); fail silently.
  }
};

export const readStoredResults = () => {
  try {
    const raw = sessionStorage.getItem('karman_results');
    if (!raw) return null;
    return normalizeDiagnostic(JSON.parse(raw));
  } catch (error) {
    return null;
  }
};

export const clearStoredResults = () => {
  try {
    sessionStorage.removeItem('karman_results');
  } catch (error) {
    // ignore
  }
};
