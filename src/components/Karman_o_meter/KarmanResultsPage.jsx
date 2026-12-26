import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { allowClick } from '../../utils/clickGuard'
import { Navigate, useNavigate } from 'react-router'
import {
  ROMContext,
  normalizeDiagnostic,
  readStoredResults,
  clearStoredResults,
} from './ROMContext'
import ScoreGauge from './ResultsComps/ScoreGauge'
import SkillPill from './ResultsComps/SkillPill'
import ShareMenu from './ResultsComps/ShareMenu'
import { copyTextToClipboard } from './ResultsComps/clipboard'
import { GENERATE_RESUME_DRAFT_ENDPOINT } from '../../config'
import {
  notifyGarudFallback,
  sanitizeUpstreamDetail,
  startJdProcessingRequest,
} from '../../utils/garudRequests'
// Phase 2 (Task 2) — live elapsed/slow-buffer wait indicator for the
// Enhance-CV Garud draft triggers below.
import GarudWaitIndicator from '../common/GarudWaitIndicator'
// Phase 5 (Task 4) — the results action bar's "Apply to Saved Job ▾"
// shortcut: strong scorers apply immediately without switching tabs.
import { ApplyToSavedJobDropdown } from '../common/ApplyToSavedJobDropdown'
import { toast } from 'react-toastify'
import {
  KARMAN_HANDOFF_STORAGE_KEY,
  PENDING_SKILLS_STORAGE_KEY,
  normalizeSuggestedSkillGroups,
} from '../Create_Resume/FormEntry/FEComponents/aiDraftUtils'

// Plain-text report used by the share menu (WhatsApp / Email / Copy).
// Phase 6 (Task 2) — the title line is omitted entirely when no reliable
// job title was extracted (extractedJobTitle None → the badge is hidden on
// the page too; the report never carries a fabricated role).
const buildReportText = (r) => {
  const strong = [...r.matched_skills, ...r.matched_keywords].join(', ') || 'None'
  const missing = [...r.missing_skills, ...r.missing_keywords].join(', ') || 'None'
  const title = typeof r.job_title === 'string' ? r.job_title.trim() : ''
  return [
    title
      ? `Karman-o-meter Audit Report — ${title}`
      : 'Karman-o-meter Audit Report',
    `Cosine Match: ${r.scores.cosine}%`,
    `JD Coverage: ${r.scores.coverage}%`,
    `JD Skills Matched: ${r.summary_counts.matched_jd_skills}/${r.summary_counts.total_jd_skills}`,
    '',
    `Strong Matches: ${strong}`,
    `Missing Skills: ${missing}`,
  ].join('\n')
}

// Small labeled pill-list section used inside both comparison cards.
// Phase 4 (Task 1) — `scrollMaxClass` constrains long lists to ~4 rows of
// pills: the pill row turns overflow-y-auto with the house `no-scrollbar`
// utility (scrollbar-width: none + ::-webkit-scrollbar hidden), so dense JDs
// scroll smoothly inside the card instead of stretching the page. Short
// lists are unaffected (max-height never forces extra height).
const PillSection = ({ title, items, variant, scrollMaxClass }) => (
  <div className='flex flex-col gap-2'>
    <h4 className='text-xs font-semibold uppercase tracking-widest text-white/50'>{title}</h4>
    <div
      className={
        'flex flex-wrap gap-2.5' +
        (scrollMaxClass ? ` no-scrollbar overflow-y-auto ${scrollMaxClass}` : '')
      }
    >
      {items.map((item, i) => (
        <SkillPill key={`${item}-${i}`} label={item} variant={variant} index={i} />
      ))}
    </div>
  </div>
)

const KarmanResultsPage = () => {
  const navigate = useNavigate()
  const context = useContext(ROMContext)

  // Results come from the shared ROMContext first, then sessionStorage fallback.
  const rawResults = context?.analysis ?? readStoredResults()
  const results = useMemo(() => (rawResults ? normalizeDiagnostic(rawResults) : null), [rawResults])
  const hasJobTitle =
    typeof rawResults?.job_title === 'string' && rawResults.job_title.trim().length > 0
  const [analyzedAt] = useState(() =>
    rawResults?.analyzed_at ? new Date(rawResults.analyzed_at) : new Date()
  )

  const [shareOpen, setShareOpen] = useState(false)
  const [copiedMissing, setCopiedMissing] = useState(false)
  const copyTimer = useRef(null)
  useEffect(() => () => clearTimeout(copyTimer.current), [])

  // Phase 2 — Enhancement Mode Selector (dual-path handoff to the builder).
  const [selectorOpen, setSelectorOpen] = useState(false)
  const [drafting, setDrafting] = useState(false)
  const [draftError, setDraftError] = useState(null)
  // Phase 2 (Task 2) — live elapsed-seconds / slow-network wait state +
  // Keep Waiting / Cancel controls shared by BOTH Enhance-CV draft triggers
  // (handleAutoDraft + handleEnhanceManually).
  const [draftWait, setDraftWait] = useState(null)
  const draftControlsRef = useRef(null)

  // Phase 0 — "What-if" skill simulator: which missing skills the user is
  // hypothetically toggling ON (declared before the early redirect return
  // below to respect the rules of hooks).
  const [toggledSkills, setToggledSkills] = useState(() => new Set())

  // No valid results anywhere -> clean redirect back to the input page.
  if (!results) {
    return <Navigate to='/karman_o_meter' replace />
  }

  const {
    scores,
    matched_skills,
    missing_skills,
    matched_keywords,
    missing_keywords,
    summary_counts,
    job_title,
    extracted_resume_text,
    job_description,
  } = results

  const totalJd = summary_counts.total_jd_skills
  const matchedJd = summary_counts.matched_jd_skills
  const hasMatches = matched_skills.length > 0 || matched_keywords.length > 0
  const hasMissing = missing_skills.length > 0 || missing_keywords.length > 0

  // Phase 0 — "What-if" simulator computed with the EXACT backend coverage
  // ratio (pipeline/step3_scorer.py::_coverage_score weights the matched
  // share of the required JD skill terms). totalRequired therefore counts
  // every JD skill term (matched + missing); keyword counts are NOT part of
  // the backend coverage weighting, so they stay out of the denominator.
  // Toggling a missing pill moves it into the matched count:
  // simulatedCoverage = (matchedCount + toggledCount) / totalRequired.
  const totalSkills = matched_skills.length + missing_skills.length
  const totalRequired = totalSkills
  const toggledCount = toggledSkills.size
  const matchedCount = matched_skills.length + toggledCount
  const simulatedCoverage =
    totalRequired > 0
      ? Math.min(100, Math.round((matchedCount / totalRequired) * 100))
      : 0

  const toggleWhatIfSkill = (skill) => {
    setToggledSkills((prev) => {
      const next = new Set(prev)
      if (next.has(skill)) next.delete(skill)
      else next.add(skill)
      return next
    })
  }

  const handleAnalyzeAnother = () => {
    clearStoredResults()
    context?.setAnalysis?.(null)
    navigate('/karman_o_meter')
  }

  const handleCopyMissing = async () => {
    const ok = await copyTextToClipboard([...missing_skills, ...missing_keywords].join(', '))
    if (ok) {
      setCopiedMissing(true)
      clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopiedMissing(false), 2000)
    }
  }

  // Phase 2 — dual-path handoff into the Resume Builder.
  const openEnhanceSelector = () => {
    setDraftError(null)
    setSelectorOpen(true)
  }

  const closeEnhanceSelector = () => {
    if (drafting) return // never dismiss mid-draft
    setSelectorOpen(false)
    setDraftError(null)
  }

  // Option B — manual handoff (FINAL v2.1 data-loss fix): the builder used to
  // arrive BLANK (only the suggestedSkills banner rode along — the parsed
  // resume was dropped). The manual path now runs the SAME grounded parser as
  // Option A (POST /generate-resume-draft → the full canonical create_resume
  // JSON: personal details, education, experiences, projects, technical
  // skills, POR + achievements — extracted from the PDF upload OR the raw
  // text input, whichever fed the audit) and hands the draft over with a
  // `manual: true` marker: /edit_resume (Phase 1 rename — the legacy
  // /create_resume redirects here) hydrates the parsed CV SILENTLY (no
  // "Garud has made changes" toast, no auto-opened popover — the user stays
  // in control and the suggestedSkills banner owns the entry). With no
  // extracted resume text (rare), it degrades to the legacy banner-only
  // handoff (blank builder) instead of failing.
  const handleEnhanceManually = async () => {
    if (!allowClick('karman-manual')) return
    if (drafting) return
    setDraftError(null)

    const resumeText = typeof extracted_resume_text === 'string' ? extracted_resume_text : ''

    // Legacy fallback — nothing parseable: banner-only handoff (blank builder).
    if (!resumeText.trim()) {
      try {
        sessionStorage.removeItem('vyapardock_ai_resume')
      } catch {
        // sessionStorage unavailable; ignore
      }
      try {
        sessionStorage.setItem(KARMAN_HANDOFF_STORAGE_KEY, '1')
      } catch {
        // storage may be unavailable; ignore
      }
      setSelectorOpen(false)
      navigate('/edit_resume', {
        state: { suggestedSkills: missing_skills, from: 'karman_o_meter' },
      })
      return
    }

    setDrafting(true)
    try {
      // Purification (Task 3) — adaptive wait: no hard 35s cutoff (the backend
      // auto-retries dense JDs with progressive 20s -> 35s -> 45s timeouts);
      // a 150s safety backstop still aborts a genuinely dead request.
      // Phase 2 (Task 2) — live elapsed-seconds / slow-network timer state.
      setDraftWait({ elapsed: 0, slow: false, keepWaiting: false })
      const { promise: draftPromise, cancel, keepWaiting } = startJdProcessingRequest(
        GENERATE_RESUME_DRAFT_ENDPOINT,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            resume_text: resumeText,
            job_description: typeof job_description === 'string' ? job_description : '',
            job_title,
            matched_skills,
            missing_skills,
          }),
        },
        { onWait: setDraftWait }
      )
      draftControlsRef.current = { cancel, keepWaiting }
      const response = await draftPromise
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        // Purification — raw gateway/HTML error strings must NEVER leak into
        // the user-facing error banner; only clean backend details pass.
        throw new Error(
          sanitizeUpstreamDetail(data?.detail || data?.error, 'Resume draft generation failed')
        )
      }
      // Phase 2 — SUBTLE fallback status (deterministic local mode took over).
      notifyGarudFallback(data)
      // Same staging-pool + handoff channel as the Garud path — the ONLY
      // difference is the `manual: true` marker (silent hydration).
      const suggestedGroups = normalizeSuggestedSkillGroups(data?.suggested_skill_groups)
      sessionStorage.setItem(
        'vyapardock_ai_resume',
        JSON.stringify({
          draft: data?.draft ?? null,
          warnings: Array.isArray(data?.warnings)
            ? data.warnings.filter((w) => typeof w === 'string')
            : [],
          iteration:
            typeof data?.iteration === 'number' && data.iteration >= 1 ? data.iteration : 1,
          job_description: typeof job_description === 'string' ? job_description : '',
          suggested_skill_groups: suggestedGroups,
          manual: true,
        })
      )
      try {
        localStorage.setItem(PENDING_SKILLS_STORAGE_KEY, JSON.stringify(suggestedGroups))
      } catch {
        // storage may be unavailable; ignore
      }
      // One-time consumed handoff flag: PATH A arrival — silent hydration.
      try {
        sessionStorage.setItem(KARMAN_HANDOFF_STORAGE_KEY, '1')
      } catch {
        // storage may be unavailable; ignore
      }
      setSelectorOpen(false)
      navigate('/edit_resume')
    } catch (error) {
      if (error?.isJdCancelled) {
        toast.info('Garud draft cancelled')
      } else {
        setDraftError(
          error?.message || 'Something went wrong while preparing your CV for manual editing.'
        )
      }
    } finally {
      draftControlsRef.current = null
      setDraftWait(null)
      setDrafting(false)
    }
  }

  // Option A — grounded AI auto-draft via POST /generate-resume-draft.
  const handleAutoDraft = async () => {
    if (!allowClick('karman-garud')) return
    if (drafting) return // disable duplicate clicks
    setDraftError(null)

    const resumeText = typeof extracted_resume_text === 'string' ? extracted_resume_text : ''
    if (!resumeText.trim()) {
      setDraftError(
        'We could not find the extracted text of your uploaded resume, so Garud cannot draft from it yet.'
      )
      return
    }

    setDrafting(true)
    try {
      // Purification (Task 3) — adaptive wait: no hard 35s cutoff (the backend
      // auto-retries dense JDs with progressive 20s -> 35s -> 45s timeouts);
      // a 150s safety backstop still aborts a genuinely dead request.
      // Phase 2 (Task 2) — live elapsed-seconds / slow-network timer state.
      setDraftWait({ elapsed: 0, slow: false, keepWaiting: false })
      const { promise: draftPromise, cancel, keepWaiting } = startJdProcessingRequest(
        GENERATE_RESUME_DRAFT_ENDPOINT,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            resume_text: resumeText,
            job_description: typeof job_description === 'string' ? job_description : '',
            job_title,
            matched_skills,
            missing_skills,
          }),
        },
        { onWait: setDraftWait }
      )
      draftControlsRef.current = { cancel, keepWaiting }
      const response = await draftPromise
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        // Purification — raw gateway/HTML error strings must NEVER leak into
        // the user-facing error banner; only clean backend details pass.
        throw new Error(
          sanitizeUpstreamDetail(data?.detail || data?.error, 'Resume draft generation failed')
        )
      }
      // Phase 2 — SUBTLE fallback status (deterministic local mode took over).
      notifyGarudFallback(data)
      // Unverified missing-skill suggestions arrive in a separate semantic
      // staging pool — never inside draft.technicalskills (zero premature CV
      // injection). Persist them for the Garud popover review UI.
      const suggestedGroups = normalizeSuggestedSkillGroups(data?.suggested_skill_groups)
      sessionStorage.setItem(
        'vyapardock_ai_resume',
        JSON.stringify({
          draft: data?.draft ?? null,
          warnings: Array.isArray(data?.warnings)
            ? data.warnings.filter((w) => typeof w === 'string')
            : [],
          iteration:
            typeof data?.iteration === 'number' && data.iteration >= 1 ? data.iteration : 1,
          job_description: typeof job_description === 'string' ? job_description : '',
          suggested_skill_groups: suggestedGroups,
        })
      )
      // Seed the persistent staging pool so a fresh Garud draft always starts
      // from THIS audit's suggestions (overwrites any stale prior pool).
      try {
        localStorage.setItem(PENDING_SKILLS_STORAGE_KEY, JSON.stringify(suggestedGroups))
      } catch {
        // storage may be unavailable; ignore
      }
      // One-time consumed handoff flag: tells /edit_resume that this is a
      // PATH A arrival (direct from Karman-o-Meter with a Garud draft) — no
      // "Load previous progress?" dialog, the latched "Garud has made changes
      // to your CV" toast and the one auto-opened popover. Consumed (removed)
      // by CreateResume on mount, so refreshes never re-trigger it.
      try {
        sessionStorage.setItem(KARMAN_HANDOFF_STORAGE_KEY, '1')
      } catch {
        // storage may be unavailable; ignore
      }
      navigate('/edit_resume')
    } catch (error) {
      if (error?.isJdCancelled) {
        toast.info('Garud draft cancelled')
      } else {
        setDraftError(error?.message || 'Something went wrong while drafting your CV.')
      }
    } finally {
      draftControlsRef.current = null
      setDraftWait(null)
      setDrafting(false)
    }
  }

  // Phase 6 (Task 2) — no fabricated title in the share menu when the audit
  // could not reliably infer one (hasJobTitle stays false → badge hidden).
  const reportTitle = job_title
    ? `Karman-o-meter Audit Report — ${job_title}`
    : 'Karman-o-meter Audit Report'
  const reportText = buildReportText(results)

  const actionBtnBase =
    'rounded-full border px-5 py-2.5 text-sm font-semibold transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-sm'

  return (
    <div className='no-scrollbar w-full min-h-0 flex-1 overflow-y-auto'>
      <div className='mx-auto flex w-full max-w-6xl flex-col items-center gap-8 px-6 py-8'>
        {/* Dedicated results page header (global <Navbar /> stays untouched above) */}
        <header
          className='animate-fade-in-up flex w-full max-w-6xl flex-col items-center gap-3 text-center'
          style={{ animationDelay: '0ms' }}
        >
          <div className='flex flex-wrap items-center justify-center gap-2'>
            <span className='inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-200'>
              <span className='text-emerald-400'>●</span> Analysis Complete
            </span>
            {totalJd > 0 && (
              <span className='inline-flex items-center rounded-full border border-indigo-400/40 bg-indigo-500/15 px-3.5 py-1.5 text-xs font-semibold text-indigo-200'>
                {matchedJd}/{totalJd} JD Skills Matched
              </span>
            )}
            <span className='inline-flex items-center rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs text-white/60'>
              🕒 {analyzedAt.toLocaleString()}
            </span>
          </div>
          <h1 className='font-[Poppins] text-3xl font-bold text-white md:text-4xl'>
            Karman-o-meter <span className='text-indigo-300'>Audit Report</span>
          </h1>
          {hasJobTitle && (
            <p className='text-sm text-white/60 md:text-base'>
              Target Role: <span className='font-semibold text-indigo-200'>{job_title}</span>
            </p>
          )}
        </header>

        {/* Hero score card */}
        <section
          className='animate-fade-in-up w-full max-w-3xl rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl backdrop-blur-sm'
          style={{ animationDelay: '75ms' }}
        >
          <ScoreGauge scores={scores} />
        </section>

        {/* Balanced 2-column comparison grid */}
        <div className='grid w-full max-w-6xl grid-cols-1 gap-5 lg:grid-cols-2'>
          {/* Left card — Strong matches */}
          <section
            className='animate-fade-in-up flex w-full flex-col gap-4 rounded-3xl border border-emerald-500/30 bg-emerald-950/20 p-6 backdrop-blur-sm'
            style={{ animationDelay: '150ms' }}
          >
            <h3 className='font-[Poppins] text-lg font-bold text-emerald-200'>✓ Your Strengths</h3>
            {hasMatches ? (
              <>
                {matched_skills.length > 0 && (
                  <PillSection title='Matched Skills' items={matched_skills} variant='matchedSkill' />
                )}
                {matched_keywords.length > 0 && (
                  <PillSection
                    title='Matched Keywords'
                    items={matched_keywords}
                    variant='matchedKeyword'
                  />
                )}
              </>
            ) : (
              <p className='text-sm text-white/50'>
                No strong matches detected yet — add more role-relevant skills and keywords to
                your resume.
              </p>
            )}
          </section>

          {/* Right card — Areas to improve */}
          <section
            className='animate-fade-in-up flex w-full flex-col gap-4 rounded-3xl border border-rose-500/30 bg-rose-950/20 p-6 backdrop-blur-sm'
            style={{ animationDelay: '225ms' }}
          >
            <div className='flex flex-wrap items-center justify-between gap-3'>
              <h3 className='font-[Poppins] text-lg font-bold text-rose-200'>
                + Missing from Resume
              </h3>
              {hasMissing && (
                <button
                  type='button'
                  onClick={handleCopyMissing}
                  className='rounded-full border border-rose-400/40 bg-rose-500/15 px-3.5 py-1.5 text-xs font-semibold text-rose-200 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:brightness-110 hover:shadow-sm'
                >
                  {copiedMissing ? '✓ Copied!' : 'Copy All Missing'}
                </button>
              )}
            </div>
            {hasMissing ? (
              <>
                {/* Manual-only guardrail reminder — Garud/AI must NEVER create,
                    modify or auto-insert skills from missing keywords; the user
                    adds them by hand (the backend also enforces this
                    deterministically in step6_resumeGenerator.py). */}
                <div className='rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2.5 text-xs font-semibold text-amber-100 md:text-[13px]'>
                  ✋ <span className='font-bold'>Manual-only:</span> missing keywords &amp; skills
                  must be added to your resume <span className='font-bold'>manually</span> — Garud
                  will never auto-insert them into your CV.
                </div>
                {/* Phase 4 (Task 1) — capped at ~4 rows of pills (4 × 34px
                    SkillPill rows + 3 × 10px gaps = 166px) with a
                    hidden-scrollbar vertical scroll. */}
                {missing_skills.length > 0 && (
                  <PillSection
                    title='Missing Skills'
                    items={missing_skills}
                    variant='missingSkill'
                    scrollMaxClass='max-h-[166px]'
                  />
                )}
                {missing_keywords.length > 0 && (
                  <PillSection
                    title='Missing Keywords'
                    items={missing_keywords}
                    variant='missingKeyword'
                    scrollMaxClass='max-h-[166px]'
                  />
                )}
              </>
            ) : (
              <p className='text-sm text-emerald-200/80'>
                🎉 Zero gaps — your resume already covers the JD skills and keywords.
              </p>
            )}

            {/* Phase 0 — interactive "What-if" skill simulator (exact backend
                coverage ratio: (matched + toggled) / total required JD skills) */}
            {missing_skills.length > 0 && totalRequired > 0 && (
              <div className='mt-auto rounded-2xl border border-white/10 bg-white/5 p-3.5 text-sm text-white/75'>
                💡 <span className='font-semibold text-amber-200'>What-if simulator:</span> toggle
                the missing skills you would add — simulated JD Coverage updates instantly.
                {/* Phase 4 (Task 1) — capped at ~4 rows of toggle pills
                    (4 × 23px rows + 3 × 6px gaps = 110px), hidden-scrollbar
                    scroll for long missing-skill lists. */}
                <div className='no-scrollbar mt-2.5 flex max-h-[110px] flex-wrap gap-1.5 overflow-y-auto'>
                  {missing_skills.map((skill) => {
                    const active = toggledSkills.has(skill)
                    return (
                      <button
                        key={skill}
                        type='button'
                        aria-pressed={active}
                        onClick={() => toggleWhatIfSkill(skill)}
                        className={
                          'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all duration-200 ease-out active:scale-95 ' +
                          (active
                            ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                            : 'border-rose-400/40 bg-rose-500/10 text-rose-200 hover:-translate-y-0.5 hover:bg-rose-500/20')
                        }
                      >
                        {active ? '✓ ' : '+ '}{skill}
                      </button>
                    )
                  })}
                </div>
                <p className='mt-2.5 text-[13px]'>
                  Simulated JD Coverage:{' '}
                  <span className='font-bold text-emerald-200'>{simulatedCoverage}%</span>
                  {toggledCount > 0
                    ? ` (up from ${scores.coverage}% — ${toggledCount} of ${missing_skills.length} missing skill${missing_skills.length > 1 ? 's' : ''} toggled on)`
                    : ' · tap a skill to simulate adding it'}
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Three-button bottom action bar (normal document flow, never absolute/fixed) */}
        <div
          className='animate-fade-in-up mt-8 flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6'
          style={{ animationDelay: '300ms' }}
        >
          <button
            type='button'
            onClick={handleAnalyzeAnother}
            className={`${actionBtnBase} border-white/15 bg-white/5 text-white/80 hover:border-white/30 hover:bg-white/10 hover:text-white`}
          >
            ← Analyze Another Resume
          </button>

          <div className='flex flex-col items-start'>
            <button
              type='button'
              onClick={() => setShareOpen((v) => !v)}
              className={`${actionBtnBase} border-indigo-400/40 bg-indigo-500/20 text-indigo-100 hover:border-indigo-300/60 hover:bg-indigo-500/30`}
            >
              Share Output {shareOpen ? '▴' : '▾'}
            </button>
            <ShareMenu open={shareOpen} title={reportTitle} text={reportText} />
          </div>

          {/* Phase 5 (Task 4) — "Apply to Saved Job ▾": auto-highlights any
              Vault Saved Job matching the audited JD (deterministic token
              overlap against the job title + JD text, then the stored
              matchScore) so a strong score converts to an application
              immediately. Selecting a job opens applyUrl in a new tab + the
              "Mark Applied" tracking toast (no active saved file here → no
              provenance attached; the stored record survives). */}
          <ApplyToSavedJobDropdown
            matchText={`${job_title || ''} ${typeof job_description === 'string' ? job_description : ''}`}
          />

          <button
            type='button'
            onClick={openEnhanceSelector}
            className={`${actionBtnBase} border-emerald-400/40 bg-emerald-500/20 text-emerald-100 hover:border-emerald-300/60 hover:bg-emerald-500/30`}
          >
            Enhance CV in Resume Builder →
          </button>
        </div>

        {/* Phase 0 — privacy assurance (mirrors the /karman_o_meter input page). */}
        <p
          className='animate-fade-in-up text-center text-[11px] text-white/40'
          style={{ animationDelay: '350ms' }}
        >
          🔒 Privacy First: Your resume is processed ephemerally in memory and is never stored on
          our servers.
        </p>
      </div>

      {/* Phase 2 — Enhancement Mode Selector (dark glassmorphic modal) */}
      {selectorOpen && (
        <div
          className='fixed inset-0 z-50 flex items-center justify-center p-4'
          role='dialog'
          aria-modal='true'
          aria-label='Enhancement mode selector'
        >
          <div
            className='animate-backdrop-fade absolute inset-0 bg-black/70 backdrop-blur-sm'
            onClick={closeEnhanceSelector}
          />
          <div className='animate-scale-in relative w-full max-w-lg rounded-3xl border border-white/10 bg-slate-900/90 p-6 shadow-2xl shadow-black/60 backdrop-blur-md sm:p-7'>
            <button
              type='button'
              onClick={closeEnhanceSelector}
              disabled={drafting}
              aria-label='Close enhancement mode selector'
              className='absolute right-4 top-4 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-bold text-white/60 transition-all duration-200 hover:bg-white/10 hover:text-white disabled:opacity-40'
            >
              ✕
            </button>

            <h2 className='font-[Poppins] text-xl font-bold text-white'>Enhance your CV</h2>
            <p className='mt-1 text-sm text-white/55'>
              Choose how the Resume Builder should pick up from your {job_title} audit.
            </p>

            <div className='mt-5 flex flex-col gap-3'>
              {/* Option A — Enhance using Garud (highlighted teal/indigo).
                  FINAL v2.1: the green 🦅 THE VYAPARBOT pill badge is gone —
                  only the clean heading, subtitle and loading state remain. */}
              <button
                type='button'
                onClick={handleAutoDraft}
                disabled={drafting}
                className='group relative flex flex-col gap-1.5 rounded-2xl border border-teal-400/40 bg-gradient-to-br from-teal-500/20 via-slate-800/60 to-indigo-500/20 p-4 text-left transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-teal-300/60 hover:shadow-lg hover:shadow-teal-950/40 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60'
              >
                <span className='font-[Poppins] text-base font-bold text-white'>
                  Enhance using Garud
                </span>
                <span className='text-xs leading-relaxed text-white/60 md:text-[13px]'>
                  Auto-parses your uploaded resume &amp; tailors bullets + missing skills to
                  this JD.
                </span>
                {drafting && (
                  <span className='mt-1 inline-flex items-center gap-2 text-xs font-semibold text-teal-200'>
                    <span className='h-3.5 w-3.5 animate-spin rounded-full border-2 border-teal-200/40 border-t-teal-200' />
                    Garud is drafting your tailored CV...
                  </span>
                )}
              </button>

              {/* Option B — Edit Manually in Builder */}
              <button
                type='button'
                onClick={handleEnhanceManually}
                disabled={drafting}
                className='flex flex-col gap-1.5 rounded-2xl border border-white/15 bg-white/5 p-4 text-left transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/10 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60'
              >
                <span className='font-[Poppins] text-base font-bold text-white'>
                  Edit Manually in Builder
                </span>
                <span className='text-xs leading-relaxed text-white/60 md:text-[13px]'>
                  Start the builder yourself and apply the missing skills
                  {missing_skills.length > 0 ? ` (${missing_skills.length} suggested)` : ''}.
                </span>
              </button>
            </div>

            {/* Phase 2 (Task 2) — live elapsed-seconds counter + the
                progressive "Slow network detected — retrying with Garud
                (Ns)..." buffering state with Keep Waiting / Cancel controls
                while either draft trigger is in flight. */}
            {drafting && (
              <div className='mt-4'>
                <GarudWaitIndicator
                  wait={draftWait}
                  label='Garud is drafting your tailored CV…'
                  onKeepWaiting={() => draftControlsRef.current?.keepWaiting?.()}
                  onCancel={() => draftControlsRef.current?.cancel?.()}
                />
              </div>
            )}

            {draftError && (
              <div className='animate-share-menu mt-4 rounded-2xl border border-rose-400/40 bg-rose-500/10 px-4 py-3'>
                <p className='text-xs font-semibold text-rose-200 md:text-sm'>⚠️ {draftError}</p>
                <button
                  type='button'
                  onClick={handleEnhanceManually}
                  className='mt-2 rounded-full border border-rose-300/50 bg-rose-500/20 px-4 py-1.5 text-xs font-bold text-rose-100 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-rose-500/30'
                >
                  Continue Manually Instead
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default KarmanResultsPage
