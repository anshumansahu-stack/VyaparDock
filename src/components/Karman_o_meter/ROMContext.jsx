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
  // Phase 6 (Task 2) — a BLANK job title means "no reliable title inferred"
  // (the backend's extractedJobTitle is None) — the results page HIDES the
  // Target Role badge instead of showing a fabricated 'Target Role'/'Data
  // Analyst' fallback.
  job_title: '',
  extracted_resume_text: '',
  job_description: '',
});

// Returns the first candidate that is a non-blank string, else ''.
const firstNonBlankString = (...candidates) => {
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim() !== '') return candidate;
  }
  return '';
};

// `extras` lets callers attach values that do not come from the API response
// itself (e.g. the submitted job_description text from the input form).
export const normalizeDiagnostic = (raw, extras = {}) => {
  if (!raw || typeof raw !== 'object') return emptyDiagnostic();

  const scores = raw.scores && typeof raw.scores === 'object' ? raw.scores : {};
  // Phase 6 (Task 2) — no more 'Target Role' string fallback: an empty title
  // means the backend could not reliably infer one (extractedJobTitle None),
  // and the results page hides the badge cleanly. A title loaded from Saved
  // Jobs / JD Storage rides the composed JD's first line through the
  // backend's deterministic extraction.
  const jobTitle =
    typeof raw.job_title === 'string' && raw.job_title.trim() ? raw.job_title : '';

  return {
    ...raw, // preserve auxiliary fields (e.g. analyzed_at) verbatim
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
    // Phase 2 handoff payload: the raw resume text (returned by the analyse
    // endpoint) and the submitted JD text must survive normalization so the
    // results page can ground the AI resume draft in them.
    extracted_resume_text: firstNonBlankString(raw.extracted_resume_text, extras.extracted_resume_text),
    job_description: firstNonBlankString(raw.job_description, extras.job_description),
  };
};

// ---------------------------------------------------------------------------
// sessionStorage persistence (key: karman_results)
// ---------------------------------------------------------------------------

export const persistResults = (results, extras = {}) => {
  try {
    // Normalize defensively so extracted_resume_text / job_description are
    // always part of the persisted karman_results payload (context state and
    // sessionStorage stay in sync because both consume this same shape).
    sessionStorage.setItem('karman_results', JSON.stringify(normalizeDiagnostic(results, extras)));
  } catch {
    // sessionStorage can be unavailable (private mode / SSR); fail silently.
  }
};

export const readStoredResults = () => {
  try {
    const raw = sessionStorage.getItem('karman_results');
    if (!raw) return null;
    return normalizeDiagnostic(JSON.parse(raw));
  } catch {
    return null;
  }
};

export const clearStoredResults = () => {
  try {
    sessionStorage.removeItem('karman_results');
  } catch {
    // ignore
  }
};

// ---------------------------------------------------------------------------
// Live-draft handoff from the Resume Builder's Re-Audit flow
// ---------------------------------------------------------------------------

// Normalize the router state passed by CreateResume.jsx's "Enter a New JD"
// option into a safe { text, label } payload (or null when absent/blank).
// KarmanRouteProvider (App.jsx) seeds its prebuiltResume state with this;
// FileEntry renders the active-source card and KarmanOMeter.analyseResume
// sends the text as `resume_text` to POST /analyse.
export const normalizePrebuiltResume = (routerState) => {
  if (!routerState || typeof routerState !== 'object') return null;
  const text =
    typeof routerState.prebuiltResumeText === 'string'
      ? routerState.prebuiltResumeText.trim()
      : '';
  if (!text) return null;
  const label =
    typeof routerState.prebuiltLabel === 'string' && routerState.prebuiltLabel.trim()
      ? routerState.prebuiltLabel.trim()
      : 'Builder_LiveDraft.txt';
  return { text, label };
};

// ---------------------------------------------------------------------------
// Live-draft persistence (sessionStorage key: vyapardock_prebuilt_resume)
// ---------------------------------------------------------------------------
// CreateResume.jsx (Re-Audit → "Enter a New JD") writes the serialized live
// CV here in addition to router state / ROMContext, so a refresh of
// /karman-o-meter keeps the newly built CV loaded. Cleared when the user
// explicitly clicks "Switch to PDF Upload" (FileEntry) or completes an
// analysis (KarmanOMeter.analyseResume / the builder's Instant Score path).

export const PREBUILT_RESUME_STORAGE_KEY = 'vyapardock_prebuilt_resume';

export const storePrebuiltResume = ({ text, label } = {}) => {
  try {
    if (typeof text === 'string' && text.trim()) {
      sessionStorage.setItem(
        PREBUILT_RESUME_STORAGE_KEY,
        JSON.stringify({
          text,
          label:
            typeof label === 'string' && label.trim() ? label : 'Builder_LiveDraft.txt',
        })
      );
    }
  } catch {
    // sessionStorage unavailable (private mode / SSR); fail silently.
  }
};

export const readStoredPrebuiltResume = () => {
  try {
    const raw = sessionStorage.getItem(PREBUILT_RESUME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const text = typeof parsed?.text === 'string' ? parsed.text.trim() : '';
    if (!text) return null;
    const label =
      typeof parsed?.label === 'string' && parsed.label.trim()
        ? parsed.label.trim()
        : 'Builder_LiveDraft.txt';
    return { text, label };
  } catch {
    return null;
  }
};

export const clearStoredPrebuiltResume = () => {
  try {
    sessionStorage.removeItem(PREBUILT_RESUME_STORAGE_KEY);
  } catch {
    // ignore
  }
};
