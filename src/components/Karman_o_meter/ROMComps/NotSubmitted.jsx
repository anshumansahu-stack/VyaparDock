import { useContext, useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router'
import { ROMContext } from '../ROMContext'
import TitleText from './TitleText'
import WelcomeText from './WelcomeText'
import AboutText from './AboutText'
import FileEntry from './InputFields/FileEntry'
import SavedJDsPopover from './InputFields/SavedJDsPopover'
import TextAreaEntry from './InputFields/TextAreaEntry'

// Landing / input view for /karman-o-meter ("Vyapar-Ready?").
// Single balanced, centered column mirroring the visual anchor of
// KarmanResultsPage: status pill -> headline -> supporting copy ->
// glassmorphic form card. (The old two-column illustration layout is gone.)
const NotSubmitted = (props) => {
  const navigate = useNavigate()
  const location = useLocation()
  const context = useContext(ROMContext)
  const analysis = context?.analysis
  const prebuiltResume = context?.prebuiltResume ?? null

  // Re-Audit entries (the builder's "Enter a New JD" option) must land on the
  // input form even when older results exist in context/sessionStorage.
  // FINAL v2 — the Vault JD Storage "Analyze in Karman-o-Meter →" handoff
  // (router state { jd }) counts as a re-audit entry too, so the page never
  // auto-redirects to stale results.
  const isReAuditEntry =
    !!location.state?.prebuiltResumeText ||
    !!location.state?.focusJd ||
    !!location.state?.jd ||
    !!prebuiltResume // refresh-restored handoff seeded from sessionStorage

  // If results are already available (context/sessionStorage) on the input
  // page, hand over to the dedicated results page.
  useEffect(() => {
    if (analysis && !isReAuditEntry) {
      navigate('/karman_o_meter/results')
    }
  }, [analysis, isReAuditEntry, navigate])

  const processing = props.processing ?? false
  // FINAL v2 — password-manager-style JD autofill popover: opens on textarea
  // focus ONLY when the user actually has saved Vault JDs.
  const [jdPopoverOpen, setJdPopoverOpen] = useState(false)
  const savedJDs = Array.isArray(props.savedJDs) ? props.savedJDs : []

  return (
    <div className='no-scrollbar w-full min-h-0 flex-1 overflow-y-auto'>
      <div className='mx-auto flex w-full max-w-3xl flex-col items-center gap-5 px-6 py-8 sm:py-12'>
        {/* Top status pill */}
        <div className='animate-fade-in-up' style={{ animationDelay: '0ms' }}>
          <TitleText />
        </div>

        {/* Headline */}
        <div className='animate-fade-in-up mt-1' style={{ animationDelay: '75ms' }}>
          <WelcomeText />
        </div>

        {/* Supporting copy */}
        <div className='animate-fade-in-up' style={{ animationDelay: '150ms' }}>
          <AboutText />
        </div>

        {/* Elevated glassmorphic form card */}
        <section className='animate-fade-in-up w-full' style={{ animationDelay: '225ms' }}>
          <div className='flex w-full flex-col gap-5 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 shadow-2xl shadow-black/40 backdrop-blur-md sm:p-8'>
            <div className='flex flex-col gap-2'>
              <span className='text-xs font-semibold uppercase tracking-widest text-slate-400'>
                1 · Upload your resume
              </span>
              <FileEntry resumeFile={props.resumeFile} setResumeFile={props.setResumeFile} />
            </div>

            <div className='flex flex-col gap-2'>
              <label
                htmlFor='jobDescription'
                className='text-xs font-semibold uppercase tracking-widest text-slate-400'
              >
                2 · Paste the job description
              </label>
              <div
                className='relative'
                onFocus={() => {
                  if (savedJDs.length > 0) setJdPopoverOpen(true)
                }}
              >
                <TextAreaEntry
                  placeholder='Paste your job description here...'
                  className='h-44'
                  id='jobDescription'
                  value={props.jobDescription}
                  onChange={(event) => props.setJobDescription(event.target.value)}
                  autoFocus={!!location.state?.focusJd}
                />
                {jdPopoverOpen && savedJDs.length > 0 && (
                  <SavedJDsPopover
                    savedJDs={savedJDs}
                    onSelect={(text) => {
                      props.setJobDescription(text)
                      setJdPopoverOpen(false)
                    }}
                    onClose={() => setJdPopoverOpen(false)}
                  />
                )}
              </div>
            </div>

            <button
              type='button'
              onClick={props.onAnalyse}
              disabled={processing}
              className='mt-1 flex w-full items-center justify-center gap-2.5 rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-semibold uppercase tracking-wider text-white shadow-lg shadow-emerald-950/50 transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-500 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50'
            >
              {processing ? (
                <>
                  <span className='h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white' />
                  Analysing…
                </>
              ) : (
                'Analyse Resume'
              )}
            </button>

            <p className='text-center text-xs text-slate-500'>
              {prebuiltResume && !props.resumeFile
                ? 'Live CV draft from the Resume Builder loaded · job description needs at least 20 characters'
                : 'PDF resume up to 5 MB · job description needs at least 20 characters'}
            </p>
          </div>
        </section>

        {/* Phase 0 — privacy assurance: ephemeral in-memory processing. */}
        <p
          className='animate-fade-in-up text-center text-[11px] text-slate-500'
          style={{ animationDelay: '300ms' }}
        >
          🔒 Privacy First: Your resume is processed ephemerally in memory and is never stored on
          our servers.
        </p>
      </div>
    </div>
  )
}

export default NotSubmitted