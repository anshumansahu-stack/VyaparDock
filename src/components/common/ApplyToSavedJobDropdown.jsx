// Phase 5 (Task 4) — the "Apply to Saved Job ▾" shortcut dropdown shared by
// the Resume Preview (/view_resume — CreateResume's view_form action bar)
// and the Karman-o-Meter results panel.
//
//   • Lazy-loads the user's Vault Saved Jobs (GET /api/vault, session
//     cookie) on FIRST OPEN — guests (401) get a sign-in hint instead.
//   • AUTO-HIGHLIGHT: the top row is the "Recommended: [Role] @ [Company]"
//     pick — the linked job first (appliedResumeId === the active resume's
//     resumeId), then the best deterministic JD-overlap match against
//     `matchText` (the Karman results page passes the audited job title +
//     JD text; the builder passes nothing), falling back to the highest
//     stored matchScore. The remaining jobs render below with their
//     status pills + Match % (bucket order preserved past the tie-breaks).
//   • Selecting a job opens its applyUrl in a NEW TAB via the shared
//     <ApplyNowAnchor> (target="_blank" rel="noopener noreferrer") and
//     fires the established "Did you complete your application…? [Mark
//     Applied]" tracking toast — carrying the active resume's resumeId +
//     title so the confirm PATCHes appliedResumeId/appliedResumeTitle
//     provenance onto /api/vault/jobs/{jobId}/status.
import { useEffect, useMemo, useRef, useState } from 'react'
import { VAULT_ENDPOINT } from '../../config'
// SESSION-TOKEN — credentials 'include' + Authorization: Bearer fallback.
import { authFetch } from '../../utils/authToken'
import { ApplyNowAnchor } from './ApplyNowAnchor'

// The four application stages (the backend's JOB_STATUSES contract) → the
// per-stage pill tones (mirrors the /vault Saved Jobs tab selector).
const STATUS_TONES = {
  Saved: 'border-white/20 bg-white/10 text-white/70',
  Applied: 'border-indigo-300/50 bg-indigo-500/25 text-indigo-100',
  Interviewing: 'border-amber-400/50 bg-amber-500/20 text-amber-100',
  'Rejected / Closed': 'border-rose-400/50 bg-rose-500/20 text-rose-200',
}

// Deterministic token bag (≥2-char alphanumeric tokens, lowercased) — the
// same zero-invention matching rule as the backend's normalized-text dedupe:
// only tokens ACTUALLY present in both texts ever count.
const tokenize = (value) =>
  String(value || '')
    .toLowerCase()
    .match(/[a-z0-9+#.]{2,}/g) || []

// Share of the audit's tokens (matchText) present in the job's text —
// 0..1; 0 when either side has no tokens.
const overlapScore = (haystack, needleTokens) => {
  const tokens = tokenize(haystack)
  if (!tokens.length || !needleTokens.length) return 0
  const present = new Set(tokens)
  let hits = 0
  for (const token of needleTokens) {
    if (present.has(token)) hits += 1
  }
  return hits / needleTokens.length
}

const matchBadgeClasses = (score) => {
  if (score >= 80) return 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
  if (score >= 50) return 'border-amber-400/50 bg-amber-500/15 text-amber-300'
  return 'border-white/15 bg-white/5 text-white/60'
}

/**
 * The "Apply to Saved Job ▾" dropdown button.
 *
 * @param {string} className    extra classes for the wrapper (positioning).
 * @param {string} resumeId     the active saved resume's resumeId (provenance
 *                              + linked-job highlight); '' when no file open.
 * @param {string} resumeTitle  the active saved resume's filename (provenance).
 * @param {string} matchText    optional JD context for the recommendation
 *                              (the Karman results page passes the audited
 *                              job title + JD text).
 */
export const ApplyToSavedJobDropdown = ({
  className = '',
  resumeId = '',
  resumeTitle = '',
  matchText = '',
}) => {
  const containerRef = useRef(null)
  const [open, setOpen] = useState(false)
  // null = never loaded · [] = loaded (empty or guest) · list = loaded jobs.
  const [jobs, setJobs] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')

  // Close on outside click / Escape (the ShareMenu house pattern).
  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  // Lazy first-open load — one GET /api/vault; a 401 simply means the
  // visitor is a guest (empty list + sign-in hint, never an error toast).
  const loadSavedJobs = async () => {
    if (loading || jobs !== null) return
    setLoading(true)
    setLoadError('')
    try {
      const response = await authFetch(VAULT_ENDPOINT)
      if (response.status === 401) {
        setJobs([])
        return
      }
      if (!response.ok) {
        throw new Error(`Could not load your Saved Jobs (HTTP ${response.status}).`)
      }
      const data = await response.json().catch(() => ({}))
      const savedJobs = data?.vault?.savedJobs
      setJobs(Array.isArray(savedJobs) ? savedJobs : [])
    } catch (error) {
      setLoadError(error?.message || 'Could not load your Saved Jobs.')
    } finally {
      setLoading(false)
    }
  }

  const toggleOpen = () => {
    const next = !open
    setOpen(next)
    if (next) loadSavedJobs()
  }

  // Ranked list — the RECOMMENDED pick first (linked resume → best JD
  // overlap → highest stored matchScore), the rest in bucket order after
  // the same tie-breaks. Deterministic — no randomness, no invention.
  const ranked = useMemo(() => {
    const list = Array.isArray(jobs) ? jobs : []
    const needle = tokenize(matchText)
    const linkedKey = String(resumeId || '').trim()
    return list
      .map((job, index) => {
        const haystack = String(job?.text || '').trim() ||
          [job?.title, job?.company, job?.location].filter(Boolean).join(' ')
        return {
          job,
          index,
          linked: linkedKey && String(job?.appliedResumeId || '').trim() === linkedKey ? 1 : 0,
          jdScore: overlapScore(haystack, needle),
          matchScore: Number(job?.matchScore || 0),
        }
      })
      .sort(
        (a, b) =>
          b.linked - a.linked ||
          b.jdScore - a.jdScore ||
          b.matchScore - a.matchScore ||
          a.index - b.index
      )
  }, [jobs, matchText, resumeId])

  const jobButtonClasses =
    'flex w-full items-start gap-2 rounded-xl border border-transparent px-3 py-2 text-left transition-all duration-150 hover:border-indigo-300/40 hover:bg-white/10'

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type='button'
        onClick={toggleOpen}
        aria-expanded={open}
        aria-haspopup='menu'
        title='Pick a Vault Saved Job to apply with the open resume'
        className='inline-flex h-10 items-center rounded-full border border-sky-400/50 bg-sky-500/20 px-4 text-xs md:text-sm font-bold text-sky-100 shadow-md shadow-sky-500/20 transition-all duration-200 ease-out hover:bg-sky-500/35 hover:text-white'
      >
        🔗 Apply to Saved Job {open ? '▴' : '▾'}
      </button>

      {open && (
        <div
          role='menu'
          aria-label='Vault Saved Jobs'
          className='animate-share-menu absolute right-0 z-50 mt-2 w-[22rem] max-w-[85vw] overflow-hidden rounded-2xl border border-white/10 bg-slate-900/95 shadow-2xl shadow-black/60 backdrop-blur-md'
        >
          <div className='border-b border-white/10 px-4 py-2.5'>
            <p className='text-[10px] font-bold uppercase tracking-[0.18em] text-white/50'>
              Vault · Saved Jobs
            </p>
          </div>

          <div className='no-scrollbar max-h-96 overflow-y-auto p-2'>
            {loading ? (
              <p className='px-3 py-4 text-center text-xs text-white/50'>Loading Saved Jobs…</p>
            ) : loadError ? (
              <p className='px-3 py-4 text-center text-xs text-rose-200'>{loadError}</p>
            ) : ranked.length === 0 ? (
              <p className='px-3 py-4 text-center text-xs leading-relaxed text-white/50'>
                Sign in with Google to see your Saved Jobs — or save listings
                from Sandhaan first.
              </p>
            ) : (
              ranked.map(({ job, linked, index }) => {
                const isTop = index === 0
                const applyUrl = String(job?.applyUrl || '').trim()
                const status = String(job?.status || 'Saved')
                const title = String(job?.title || '').trim() || 'Untitled job'
                const company = String(job?.company || '').trim()
                const body = (
                  <span className='flex min-w-0 flex-1 flex-col gap-1'>
                    <span className='text-xs font-bold leading-snug text-white'>
                      {isTop ? '⭐ Recommended: ' : ''}
                      {title}
                      {company ? ` @ ${company}` : ''}
                    </span>
                    <span className='flex flex-wrap items-center gap-1.5'>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9px] font-bold ${
                          STATUS_TONES[status] || STATUS_TONES.Saved
                        }`}
                      >
                        {status}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9px] font-bold ${matchBadgeClasses(
                          Number(job?.matchScore || 0)
                        )}`}
                      >
                        {Number(job?.matchScore || 0)}% match
                      </span>
                      {linked ? (
                        <span className='rounded-full border border-sky-300/40 bg-sky-500/15 px-2 py-0.5 text-[9px] font-bold text-sky-100'>
                          📄 this resume linked
                        </span>
                      ) : null}
                    </span>
                  </span>
                )
                return (
                  <div key={String(job?.jobId || job?.id || index)}>
                    {applyUrl ? (
                      // ApplyNowAnchor — the literal target="_blank"
                      // rel="noopener noreferrer" contract + the "Mark
                      // Applied" tracking toast carrying the resume
                      // provenance (appliedResumeId / appliedResumeTitle).
                      <ApplyNowAnchor
                        job={job}
                        resumeId={resumeId}
                        resumeTitle={resumeTitle}
                        className={jobButtonClasses}
                      >
                        {body}
                      </ApplyNowAnchor>
                    ) : (
                      <div className={`${jobButtonClasses} cursor-not-allowed opacity-60`}>
                        {body}
                        <span className='mt-0.5 text-[9px] font-bold text-white/40'>
                          no apply link
                        </span>
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default ApplyToSavedJobDropdown