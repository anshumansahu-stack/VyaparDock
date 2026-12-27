import { useContext, useEffect } from 'react'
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
  // FINAL v2.1 — "Select from Saved ▾" header dropdown (the old focus-triggered
  // bottom popover is gone); the component renders nothing while empty.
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
              {/* FINAL v2.1 — compact "Select from Saved ▾" dropdown aligned
                  with the section heading (right side); the bottom focus
                  popover is gone. */}
              <div className='flex items-center justify-between gap-3'>
                <label
                  htmlFor='jobDescription'
                  className='text-xs font-semibold uppercase tracking-widest text-slate-400'
                >
                  2 · Paste the job description
                </label>
                <SavedJDsPopover
                  savedJDs={savedJDs}
                  onSelect={(text) => props.setJobDescription(text)}
                />
              </div>
              <TextAreaEntry
                placeholder='Paste your job description here...'
                className='h-44'
                id='jobDescription'
                value={props.jobDescription}
                onChange={(event) => props.setJobDescription(event.target.value)}
                autoFocus={!!location.state?.focusJd}
              />
            </div>

            {/* Purification (Task 3) — adaptive wait: the CTA carries a live
                elapsed-seconds counter while analysing; past 20s the status
                flips to "Slow network detected" and Keep Waiting / Cancel
                controls appear so high-latency-network users can let a dense
                multi-track JD finish cleanly (Keep Waiting also removes the
                150s safety backstop) or abort it themselves. */}
            {(() => {
              const slowNetwork = Boolean(props.jdWait?.slow) && !props.jdWait?.keepWaiting
              return (
                <div className='mt-1 flex w-full flex-col gap-2'>
                  <button
                    type='button'
                    onClick={props.onAnalyse}
                    disabled={processing}
                    className='flex w-full items-center justify-center gap-2.5 rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-semibold uppercase tracking-wider text-white shadow-lg shadow-emerald-950/50 transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-500 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50'
                  >
                    {processing ? (
                      <>
                        <span className='h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white' />
                        {slowNetwork
                          ? `Slow network detected — still analysing (${props.jdWait.elapsed}s)...`
                          : `Analysing…${props.jdWait ? ` (${props.jdWait.elapsed}s)` : ''}`}
                      </>
                    ) : (
                      'Analyse Resume'
                    )}
                  </button>
                  {processing && slowNetwork && (
                    <div className='flex items-center justify-center gap-2'>
                      <button
                        type='button'
                        onClick={props.onKeepWaiting}
                        className='cursor-pointer rounded-full border border-emerald-400/50 bg-emerald-500/20 px-3 py-1.5 text-[11px] font-bold text-emerald-100 transition-all hover:bg-emerald-500/35'
                      >
                        ⏳ Keep Waiting
                      </button>
                      <button
                        type='button'
                        onClick={props.onCancelJd}
                        className='cursor-pointer rounded-full border border-rose-400/50 bg-rose-500/15 px-3 py-1.5 text-[11px] font-bold text-rose-200 transition-all hover:bg-rose-500/30'
                      >
                        ✕ Cancel
                      </button>
                    </div>
                  )}
                </div>
              )
            })()}

            <p className='text-center text-xs text-slate-500'>
              {prebuiltResume && !props.resumeFile
                ? 'Live CV draft from the Resume Builder loaded · job description needs at least 20 characters'
                : 'PDF resume up to 5 MB · job description needs at least 20 characters'}
            </p>
          </div>
        </section>

        {/* Phase 7 — privacy assurance: the EXACT truth — stateless audits
            never persist the uploaded file, while anything explicitly saved to
            the Vault lives under the user's Google account and is deletable. */}
        <p
          className='animate-fade-in-up text-center text-[11px] text-slate-500'
          style={{ animationDelay: '300ms' }}
        >
          🔒 Privacy: this audit is processed in memory only — your uploaded file is not stored.
          Anything you save to your Vault stays under your Google account and is deletable anytime.
        </p>
      </div>
    </div>
  )
}

export default NotSubmitted