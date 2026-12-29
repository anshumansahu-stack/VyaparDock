// ---------------------------------------------------------------------------
// Phase 3B — Sandhaan (VyaparSearch) API helpers.
//
// Thin fetch wrappers around the five backend endpoints (config.js). The
// session-cookie endpoints (profile-skills / save-jd) always send
// credentials: 'include' — the house convention from AuthProvider/VaultPage.
// A 401 on profile-skills is NOT an error here: it simply means the visitor
// is a guest, and the workspace renders its empty-vault guardrail banner.
// ---------------------------------------------------------------------------
import {
  SANDHAAN_PROFILE_SKILLS_ENDPOINT,
  SANDHAAN_SEARCH_ENDPOINT,
  SANDHAAN_SAVE_JD_ENDPOINT,
  SANDHAAN_SAVE_BOTH_ENDPOINT,
  VAULT_JOBS_ENDPOINT,
  VAULT_JOB_STATUS_ENDPOINT,
  SKILLS_LIBRARY_ENDPOINT,
  SKILLS_NORMALIZE_ENDPOINT,
} from '../../config'
// SESSION-TOKEN — the session-gated calls ride authFetch: credentials
// 'include' + Authorization: Bearer fallback for strict cookie blockers.
import { authFetch } from '../../utils/authToken'

const JSON_HEADERS = { 'Content-Type': 'application/json' }

// Pulls the backend's HTTPException `detail` out of an error response body.
const readDetail = async (response, fallback) => {
  try {
    const data = await response.json()
    if (data && typeof data.detail === 'string' && data.detail) return data.detail
  } catch {
    // Non-JSON body — fall through to the generic message.
  }
  return fallback
}

// GET /api/sandhaan/profile-skills — aggregated vault skills (technicalSkills
// + hidden per-entry skillBags). Returns { guest: true, skills: [] } on a 401
// so the workspace can show the populate-your-vault banner instead of failing.
export const fetchProfileSkills = async () => {
  const response = await authFetch(SANDHAAN_PROFILE_SKILLS_ENDPOINT)
  if (response.status === 401) return { guest: true, skills: [] }
  if (!response.ok) {
    throw new Error(await readDetail(response, 'Could not load your profile skills.'))
  }
  const data = await response.json()
  return { guest: false, skills: Array.isArray(data.skills) ? data.skills : [] }
}

// POST /api/sandhaan/search — the full SandhaanSearchRequest payload. The
// backend serves filter/pill/sort toggles from its lazy Jooble cache, so
// rapid re-searches never burn upstream API quota.
export const searchJobs = async (payload) => {
  const response = await authFetch(SANDHAAN_SEARCH_ENDPOINT, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    throw new Error(await readDetail(response, 'Job search failed. Please try again.'))
  }
  return response.json()
}

// Phase 5 — the shared SandhaanJobCard → SaveJobRequest mapper (the backend
// composes the deterministic JD text server-side; salary accepts the card's
// salaryDisplay or a saved job's salary; jobId is the provider-native
// listing id — the dedupe key for re-saves).
const jobSaveBody = (job) => ({
  jobId: String(job?.jobId || job?.id || ''),
  title: String(job?.title || ''),
  company: String(job?.company || ''),
  location: String(job?.location || ''),
  applyUrl: String(job?.applyUrl || ''),
  source: String(job?.source || ''),
  salary: String(job?.salary || job?.salaryDisplay || ''),
  description: String(job?.description || ''),
  matchScore: Number(job?.matchScore || 0),
  matchedSkills: Array.isArray(job?.matchedSkills) ? job.matchedSkills : [],
  missingSkills: Array.isArray(job?.missingSkills) ? job.missingSkills : [],
})

const postJson = async (url, body, fallback) => {
  const response = await authFetch(url, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    throw new Error(await readDetail(response, fallback))
  }
  return response.json()
}

// Phase 5 — "Save Job": POST /api/vault/jobs into the dedicated Saved Jobs
// bucket (Phase 5 contract — jobId/matchScore/matched+missingSkills/status;
// per-user maxStorageLimit cap, 409 when full — never a silent FIFO
// eviction; jobId/applyUrl/text dedupe bumps the existing entry and never
// downgrades a tracked application status).
export const saveJobToVault = (job) =>
  postJson(VAULT_JOBS_ENDPOINT, jobSaveBody(job), 'Could not save this job to your Vault.')

// Phase 5 — "Save JD": the legacy /api/sandhaan/save-jd (composed JD text
// into the savedJDs bucket — the QuickCraft Garud auto-select source).
export const saveJdToVault = (job) =>
  postJson(SANDHAAN_SAVE_JD_ENDPOINT, { job }, 'Could not save this JD to your Vault.')

// Phase 5 — "Save Both": POST /api/sandhaan/save-both writes the job into
// Saved Jobs AND the composed JD text into JD Storage in ONE atomic request.
export const saveBothToVault = (job) =>
  postJson(
    SANDHAAN_SAVE_BOTH_ENDPOINT,
    jobSaveBody(job),
    'Could not save this job to your Vault.'
  )

// Phase 5 — the Apply Now tracking flow: auto-save (or update) the listing
// with status "Applied" (the backend stamps appliedAt on the first Applied
// marking; a dedupe match refreshes content without downgrading status).
export const markJobApplied = (job) =>
  postJson(
    VAULT_JOBS_ENDPOINT,
    { ...jobSaveBody(job), status: 'Applied' },
    'Could not mark this job as applied.'
  )

// Phase 5 — the Saved Jobs 4-stage status selector: PATCH
// /api/vault/jobs/{jobId}/status ('Saved' | 'Applied' | 'Interviewing' |
// 'Rejected / Closed'). Phase 5 final polish — the OPTIONAL `provenance`
// object ({ appliedResumeId, appliedResumeTitle }) attaches the Vault
// resume version the user submitted (the /view_resume and
// /karman_o_meter "Apply to Saved Job" flows pass the active resume's
// identity); blank/omitted values never erase the stored record.
export const updateJobStatus = async (jobId, status, provenance) => {
  const body = { status }
  const resumeId = String(provenance?.appliedResumeId || '').trim()
  const resumeTitle = String(provenance?.appliedResumeTitle || '').trim()
  if (resumeId) body.appliedResumeId = resumeId
  if (resumeTitle) body.appliedResumeTitle = resumeTitle
  const response = await authFetch(VAULT_JOB_STATUS_ENDPOINT(jobId), {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    throw new Error(await readDetail(response, 'Could not update the job status.'))
  }
  return response.json()
}

// GET /api/skills/library?q= — master skill-pill autocomplete (canonical
// dictionary + curated domain skills, prefix/substring/compact matching).
export const fetchSkillLibrary = async (query) => {
  const params = new URLSearchParams({ q: query || '', limit: '8' })
  const response = await fetch(`${SKILLS_LIBRARY_ENDPOINT}?${params.toString()}`)
  if (!response.ok) {
    throw new Error(await readDetail(response, 'Skill library search failed.'))
  }
  const data = await response.json()
  return Array.isArray(data.results) ? data.results : []
}

// POST /api/skills/normalize — server-side canonical normalization of typed
// tags. The workspace ALSO runs the result through tagUtils.js
// (sanitizeSkillTagList + capitalizeTag + canonicalTags.json) client-side —
// the zero-hallucination invariant is enforced on BOTH sides.
export const normalizeSkillTags = async (tags) => {
  const response = await fetch(SKILLS_NORMALIZE_ENDPOINT, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ tags }),
  })
  if (!response.ok) {
    throw new Error(await readDetail(response, 'Could not normalize that skill.'))
  }
  const data = await response.json()
  return Array.isArray(data.tags) ? data.tags : []
}

// Composes the JD text handed to /quick_craft and /karman_o_meter (the
// established `{ jd }` router-state contract from Vault JDStorageTab) — and
// mirrored byte-for-byte by the backend save-jd composition so a saved card
// and a handoff carry identical text.
export const composeJdText = (job) => {
  if (!job || typeof job !== 'object') return ''
  const title = String(job.title || '').trim()
  const subLine = [job.company, job.location, job.salaryDisplay]
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .join(' · ')
  return [title, subLine, String(job.description || '').trim()]
    .filter(Boolean)
    .join('\n')
}

// Stable dedupe key for the "Saved to Vault" button state.
export const jobSaveKey = (job) =>
  String(job?.id || `${job?.company || ''}|${job?.title || ''}`).toLowerCase()