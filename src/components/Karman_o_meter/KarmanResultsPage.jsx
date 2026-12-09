import React, { useContext, useEffect, useMemo, useRef, useState } from 'react'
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

// Plain-text report used by the share menu (WhatsApp / Email / Copy).
const buildReportText = (r) => {
  const strong = [...r.matched_skills, ...r.matched_keywords].join(', ') || 'None'
  const missing = [...r.missing_skills, ...r.missing_keywords].join(', ') || 'None'
  return [
    `Karman-o-meter Audit Report — ${r.job_title}`,
    `Cosine Match: ${r.scores.cosine}%`,
    `JD Coverage: ${r.scores.coverage}%`,
    `JD Skills Matched: ${r.summary_counts.matched_jd_skills}/${r.summary_counts.total_jd_skills}`,
    '',
    `Strong Matches: ${strong}`,
    `Missing Skills: ${missing}`,
  ].join('\n')
}

// Small labeled pill-list section used inside both comparison cards.
const PillSection = ({ title, items, variant }) => (
  <div className='flex flex-col gap-2'>
    <h4 className='text-xs font-semibold uppercase tracking-widest text-white/50'>{title}</h4>
    <div className='flex flex-wrap gap-2.5'>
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

  // No valid results anywhere -> clean redirect back to the input page.
  if (!results) {
    return <Navigate to='/karman-o-meter' replace />
  }

  const {
    scores,
    matched_skills,
    missing_skills,
    matched_keywords,
    missing_keywords,
    summary_counts,
    job_title,
  } = results

  const totalJd = summary_counts.total_jd_skills
  const matchedJd = summary_counts.matched_jd_skills
  const hasMatches = matched_skills.length > 0 || matched_keywords.length > 0
  const hasMissing = missing_skills.length > 0 || missing_keywords.length > 0

  // "What-if" simulator: adding up to 2 missing skills lifts JD coverage.
  const addCount = Math.min(2, missing_skills.length)
  const simulatedCoverage = Math.min(
    100,
    Math.round(scores.coverage) + Math.round((addCount / totalJd) * 100)
  )

  const handleAnalyzeAnother = () => {
    clearStoredResults()
    context?.setAnalysis?.(null)
    navigate('/karman-o-meter')
  }

  const handleCopyMissing = async () => {
    const ok = await copyTextToClipboard([...missing_skills, ...missing_keywords].join(', '))
    if (ok) {
      setCopiedMissing(true)
      clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopiedMissing(false), 2000)
    }
  }

  const handleResumeBuilder = () => {
    navigate('/create-resume', { state: { suggestedSkills: missing_skills } })
  }

  const reportTitle = `Karman-o-meter Audit Report — ${job_title}`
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
                {missing_skills.length > 0 && (
                  <PillSection title='Missing Skills' items={missing_skills} variant='missingSkill' />
                )}
                {missing_keywords.length > 0 && (
                  <PillSection
                    title='Missing Keywords'
                    items={missing_keywords}
                    variant='missingKeyword'
                  />
                )}
              </>
            ) : (
              <p className='text-sm text-emerald-200/80'>
                🎉 Zero gaps — your resume already covers the JD skills and keywords.
              </p>
            )}

            {/* Score simulator / what-if nudge */}
            {missing_skills.length > 0 && totalJd > 0 && (
              <div className='mt-auto rounded-2xl border border-white/10 bg-white/5 p-3.5 text-sm text-white/75'>
                💡 <span className='font-semibold text-amber-200'>What-if:</span> adding just{' '}
                {addCount} missing skill{addCount > 1 ? 's' : ''} could raise your JD Coverage from{' '}
                {scores.coverage}% to ~{simulatedCoverage}%.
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

          <button
            type='button'
            onClick={handleResumeBuilder}
            className={`${actionBtnBase} border-emerald-400/40 bg-emerald-500/20 text-emerald-100 hover:border-emerald-300/60 hover:bg-emerald-500/30`}
          >
            Take me to Resume Builder →
          </button>
        </div>
      </div>
    </div>
  )
}

export default KarmanResultsPage
