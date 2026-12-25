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
  VAULT_JOBS_ENDPOINT,
  SKILLS_LIBRARY_ENDPOINT,
  SKILLS_NORMALIZE_ENDPOINT,
} from '../../config'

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
  const response = await fetch(SANDHAAN_PROFILE_SKILLS_ENDPOINT, { credentials: 'include' })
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
  const response = await fetch(SANDHAAN_SEARCH_ENDPOINT, {
    method: 'POST',
    headers: JSON_HEADERS,
    credentials: 'include',
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    throw new Error(await readDetail(response, 'Job search failed. Please try again.'))
  }
  return response.json()
}

// Phase 3 — POST /api/vault/jobs: one-click job card into the dedicated
// Saved Jobs bucket (per-user maxStorageLimit cap, 409 when full — never a
// silent FIFO eviction; apply-URL/text dedupe bumps the existing entry).
// The legacy /api/sandhaan/save-jd (savedJDs) endpoint stays live for
// backward compatibility but the workspace now saves JOBS as jobs.
export const saveJobToVault = async (job) => {
  const response = await fetch(VAULT_JOBS_ENDPOINT, {
    method: 'POST',
    headers: JSON_HEADERS,
    credentials: 'include',
    body: JSON.stringify({
      title: job?.title || '',
      company: job?.company || '',
      location: job?.location || '',
      applyUrl: job?.applyUrl || '',
      source: job?.source || '',
      description: job?.description || '',
      salaryDisplay: job?.salaryDisplay || '',
    }),
  })
  if (!response.ok) {
    throw new Error(await readDetail(response, 'Could not save this job to your Vault.'))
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