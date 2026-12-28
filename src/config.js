// Configuration for API endpoints
// This allows us to easily switch between different environments

const rawApiBaseUrl =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD
    ? 'https://vyapardock-backend.onrender.com'
    : 'http://localhost:8000');

const apiBaseUrl = rawApiBaseUrl.replace(/\/+$/, '');

// Named exports so feature modules can import endpoints directly.
export const API_BASE_URL = apiBaseUrl;

// Phase 2 - grounded AI resume drafting endpoint (POST JSON body).
export const GENERATE_RESUME_DRAFT_ENDPOINT = `${API_BASE_URL}/generate-resume-draft`;

// Subphase 2B - Google OAuth + Master Profile Vault endpoints. The backend
// serves these under a single /api-prefixed path in every environment.
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
export const AUTH_GOOGLE_ENDPOINT = `${apiBaseUrl}/api/auth/google`;
// REDIRECT-FIX — Google GIS ux_mode='redirect' form_post callback: <GoogleLogin
// login_uri> points HERE so Google's POST lands on FastAPI (which verifies the
// credential and 303-redirects to {FRONTEND_URL}/vault) instead of the Vercel
// static frontend (405 on POST). Works on both backends via API_BASE_URL.
export const AUTH_GOOGLE_REDIRECT_ENDPOINT = `${apiBaseUrl}/api/auth/google/redirect`;
export const AUTH_ME_ENDPOINT = `${apiBaseUrl}/api/auth/me`;
export const AUTH_LOGOUT_ENDPOINT = `${apiBaseUrl}/api/auth/logout`;
export const VAULT_ENDPOINT = `${apiBaseUrl}/api/vault`;
// Subphase 2C - Garud smart project ingestion (README / proof-of-work analysis).
export const PROJECT_INGEST_ENDPOINT = `${apiBaseUrl}/api/vault/projects/ingest`;
// Subphase 2D - QuickCraft Garud JD auto-select (vault-only selection).
export const QUICKCRAFT_AUTOSELECT_ENDPOINT = `${apiBaseUrl}/api/vault/quickcraft/auto-select`;
// Subphase 2E - per-entry granular AI refinement (/create_resume entry cards).
export const REFINE_ENTRY_ENDPOINT = `${apiBaseUrl}/api/resume/refine-entry`;
// FINAL v2 - Master Vault 10-slot artifact storage (JD / resume / cover-letter buckets).
export const VAULT_ARTIFACT_JD_ENDPOINT = `${apiBaseUrl}/api/vault/artifacts/jd`;
export const VAULT_ARTIFACT_RESUME_ENDPOINT = `${apiBaseUrl}/api/vault/artifacts/resume`;
export const VAULT_ARTIFACT_COVER_ENDPOINT = `${apiBaseUrl}/api/vault/artifacts/cover-letter`;
// Purification - ATOMIC FILE-LIKE saved resume units (true local-file semantics):
// POST /api/vault/resumes creates a new unit; PUT overwrites in place; PATCH
// renames; DELETE removes exactly one resumeId. VAULT_RESUME_ENDPOINT(resumeId)
// serves PUT / PATCH / DELETE for a single unit.
export const VAULT_RESUMES_ENDPOINT = `${apiBaseUrl}/api/vault/resumes`;
export const VAULT_RESUME_ENDPOINT = (resumeId) =>
  `${apiBaseUrl}/api/vault/resumes/${encodeURIComponent(resumeId)}`;
export const VAULT_ARTIFACT_DELETE_ENDPOINT = (bucket, itemId) =>
  `${apiBaseUrl}/api/vault/artifacts/${encodeURIComponent(bucket)}/${encodeURIComponent(itemId)}`;
// Phase 3 - Saved Jobs bucket (Sandhaan one-click job saves) + the bulk
// "Clear Storage" endpoints. VAULT_CLEAR_ENDPOINT(bucket) takes 'resumes' |
// 'jds' | 'jobs' and DELETEs exactly that one storage bucket.
export const VAULT_JOBS_ENDPOINT = `${apiBaseUrl}/api/vault/jobs`;
export const VAULT_JOB_ENDPOINT = (jobId) =>
  `${apiBaseUrl}/api/vault/jobs/${encodeURIComponent(jobId)}`;
export const VAULT_CLEAR_ENDPOINT = (bucket) =>
  `${apiBaseUrl}/api/vault/${encodeURIComponent(bucket)}`;
// Phase 5 - the application-status pipeline (PATCH .../status): 'Saved' →
// 'Applied' (stamps appliedAt) → 'Interviewing' → 'Rejected / Closed'.
export const VAULT_JOB_STATUS_ENDPOINT = (jobId) =>
  `${apiBaseUrl}/api/vault/jobs/${encodeURIComponent(jobId)}/status`;

// Phase 3B - Sandhaan (VyaparSearch) job-search workspace endpoints.
// Profile skills / save-jd ride the session cookie (credentials: 'include');
// the skill library + normalize endpoints are public.
export const SANDHAAN_PROFILE_SKILLS_ENDPOINT = `${apiBaseUrl}/api/sandhaan/profile-skills`;
export const SANDHAAN_SEARCH_ENDPOINT = `${apiBaseUrl}/api/sandhaan/search`;
export const SANDHAAN_SAVE_JD_ENDPOINT = `${apiBaseUrl}/api/sandhaan/save-jd`;
// Phase 5 - atomic "Save Both": the job card into Saved Jobs AND the
// composed JD text into JD Storage in ONE request (single surgical $set).
export const SANDHAAN_SAVE_BOTH_ENDPOINT = `${apiBaseUrl}/api/sandhaan/save-both`;
export const SKILLS_LIBRARY_ENDPOINT = `${apiBaseUrl}/api/skills/library`;
export const SKILLS_NORMALIZE_ENDPOINT = `${apiBaseUrl}/api/skills/normalize`;

const config = {
  apiBaseUrl,
  karmanMeterEndpoint: `${apiBaseUrl}/karman_o_meter`,
  generateResumeDraftEndpoint: GENERATE_RESUME_DRAFT_ENDPOINT,
};

export default config;
