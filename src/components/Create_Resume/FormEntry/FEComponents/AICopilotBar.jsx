import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'react-toastify'
import { GENERATE_RESUME_DRAFT_ENDPOINT } from '../../../../config'
import { readStoredResults } from '../../../Karman_o_meter/ROMContext'
import { countVerifyTokens, normalizeAiDraft, stripVerifyMarkers } from './aiDraftUtils'

const QUICK_REFINEMENT_CHIPS = [
  'Quantify impact with metrics',
  'Integrate missing JD keywords',
  'Make bullets sharper & concise',
]

// Phase 0 — bounded refinement stop rule: Garud stops iterating at 5 rounds
// so a draft can never churn endlessly; the user then approves & finalizes
// or edits fields directly.
const MAX_GARUD_ROUNDS = 5

// ---------------------------------------------------------------------------
// Garud FAB + Popover (🦅 Garud — The VyaparBot)
// Phase 4 converted the old top AICopilotBar banner — which pushed the whole
// builder layout down — into a floating bottom-right widget:
//   • FAB: fixed bottom-6 right-6 z-50 circular glassmorphic orb (print:hidden)
//     with a pulsing amber notification dot whenever a Garud draft is active
//     or any [VERIFY] markers remain in the form, plus a hover tooltip.
//   • Popover: fixed bottom-24 right-6 z-50 glassmorphic card (animate-scale-in)
//     holding every original control — Draft v{N} badge, Undo / Previous
//     Version, [VERIFY] transparency notice, quick-refinement chips, custom
//     refinement prompt + Refine, and Approve & Finalize. The ✕ minimizes the
//     popover back into the corner orb without losing state (the draft itself
//     lives in react-hook-form / localStorage, and open/minimize is internal).
// CreateResume mounts this component once (always) and re-keys it when
// aiDraftMeta.active flips, so the popover auto-opens exactly once on arrival
// from "Enhance using Garud" — no effects, lint-clean under react-hooks v7.
// ---------------------------------------------------------------------------
const AICopilotBar = ({ methods, aiDraftMeta, setAiDraftMeta, draftHistory, setDraftHistory }) => {
  const navigate = useNavigate()
  const [open, setOpen] = useState(() => Boolean(aiDraftMeta?.active))
  const [refining, setRefining] = useState(false)
  const [refineError, setRefineError] = useState(null)
  const [instruction, setInstruction] = useState('')

  // Grounding context (raw resume text + JD) comes from the persisted
  // Karman-o-meter results in sessionStorage.
  const karman = useMemo(() => readStoredResults(), [])
  const resumeText =
    typeof karman?.extracted_resume_text === 'string' ? karman.extracted_resume_text : ''
  const jobDescription =
    typeof aiDraftMeta?.jobDescription === 'string' && aiDraftMeta.jobDescription
      ? aiDraftMeta.jobDescription
      : typeof karman?.job_description === 'string'
        ? karman.job_description
        : ''

  const warnings = Array.isArray(aiDraftMeta?.warnings) ? aiDraftMeta.warnings : []
  const version = Math.max(1, aiDraftMeta?.iteration || draftHistory.length || 1)
  const canUndo = draftHistory.length > 1

  // Bounded stop rule (Phase 0): refinement calls hard-stop at MAX_GARUD_ROUNDS;
  // a gentle diminishing-returns nudge appears once round 3 is reached.
  const roundsReached = version >= MAX_GARUD_ROUNDS
  const showDiminishingTip = !roundsReached && version >= 3

  // Live form snapshot — powers the FAB's pulsing [VERIFY] notification dot.
  const verifyCount = countVerifyTokens(methods.watch())
  const needsAttention = Boolean(aiDraftMeta?.active) || verifyCount > 0

  const persistDraft = (values) => {
    try {
      localStorage.setItem('vyapardock_resume_cache', JSON.stringify(values))
    } catch {
      // storage may be unavailable; ignore
    }
  }

  // Iterative refinement — POST /generate-resume-draft with the current form
  // snapshot as `current_draft` plus the natural-language instruction.
  const handleRefine = async (preset) => {
    if (roundsReached) return // hard stop — no further refinement calls at the cap
    const refinementInstruction = (typeof preset === 'string' ? preset : instruction).trim()
    if (!refinementInstruction || refining) return
    setRefineError(null)

    if (!resumeText.trim()) {
      setRefineError(
        'Garud needs your analyzed resume text to refine this draft — run a Karman-o-meter audit first. You can still edit manually or approve.'
      )
      return
    }

    setRefining(true)
    try {
      const response = await fetch(GENERATE_RESUME_DRAFT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resume_text: resumeText,
          job_description: jobDescription,
          current_draft: methods.getValues(),
          refinement_instruction: refinementInstruction,
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.detail || data?.error || 'AI refinement failed')
      }
      const newDraft = normalizeAiDraft(data?.draft ?? data)
      // Push the current form snapshot onto the version stack, then swap in
      // the refined draft and persist it.
      const snapshot = methods.getValues()
      setDraftHistory((prev) => [...prev, snapshot])
      methods.reset(newDraft)
      persistDraft(newDraft)
      setAiDraftMeta((prev) => ({
        ...prev,
        iteration: Math.max(1, prev?.iteration || 1) + 1,
        warnings: Array.isArray(data?.warnings)
          ? data.warnings.filter((w) => typeof w === 'string')
          : prev?.warnings || [],
        jobDescription:
          typeof data?.job_description === 'string' && data.job_description
            ? data.job_description
            : prev?.jobDescription || '',
      }))
      setInstruction('')
      toast.success('Garud refined your CV draft 🦅')
    } catch (error) {
      setRefineError(error?.message || 'Something went wrong while refining the draft.')
    } finally {
      setRefining(false)
    }
  }

  // Undo — pop the prior snapshot off the version stack and restore it.
  const handleUndo = () => {
    if (!canUndo) return
    const snapshot = draftHistory[draftHistory.length - 1]
    const nextHistory = draftHistory.slice(0, -1)
    const cleanSnapshot = normalizeAiDraft(snapshot)
    setDraftHistory(nextHistory)
    methods.reset(cleanSnapshot)
    persistDraft(cleanSnapshot)
    setAiDraftMeta((prev) => ({ ...prev, iteration: Math.max(1, nextHistory.length) }))
    toast.info('Reverted to the previous draft version.')
  }

  // Approval gate — strip every [VERIFY] / (VERIFY) marker, persist the clean
  // CV, deactivate the studio, collapse the popover and jump to the final
  // view/print page.
  const handleApprove = () => {
    const cleanedValues = stripVerifyMarkers(methods.getValues())
    methods.reset(cleanedValues)
    persistDraft(cleanedValues)
    try {
      sessionStorage.removeItem('vyapardock_ai_resume')
    } catch {
      // ignore
    }
    setAiDraftMeta((prev) => ({ ...prev, active: false }))
    setDraftHistory([])
    setOpen(false)
    toast.success('CV approved and finalized — review and export your PDF.')
    navigate('/create_resume/view_form')
  }

  const chipCls =
    'rounded-full border border-indigo-400/40 bg-indigo-500/15 px-3 py-1 text-[11px] font-semibold text-indigo-200 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-indigo-500/25 disabled:pointer-events-none disabled:opacity-50'

  return (
    <>
      {/* ---- Floating Garud trigger orb (bottom-right, never in flow) ---- */}
      <button
        type='button'
        onClick={() => setOpen((v) => !v)}
        aria-label='Garud — The VyaparBot'
        aria-expanded={open}
        title='Garud — The VyaparBot'
        className='no-print group fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-indigo-600 text-2xl shadow-2xl shadow-black/40 transition-all duration-200 ease-out hover:scale-105 active:scale-95 print:hidden'
      >
        <span aria-hidden='true'>🦅</span>
        {/* Pulsing notification dot — Garud draft active or [VERIFY] items left */}
        {needsAttention && (
          <span className='pointer-events-none absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5' aria-hidden='true'>
            <span className='absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75' />
            <span className='relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-slate-950 bg-amber-400' />
          </span>
        )}
        {/* Hover tooltip */}
        <span
          role='tooltip'
          className='pointer-events-none absolute right-[4.25rem] top-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg border border-white/10 bg-slate-900/95 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-100 opacity-0 shadow-xl backdrop-blur-md transition-opacity duration-200 ease-out group-hover:opacity-100'
        >
          Garud — The VyaparBot
        </span>
      </button>

      {/* ---- Floating Garud popover panel ---- */}
      {open && (
        <div className='no-print animate-scale-in fixed bottom-24 right-6 z-50 flex max-h-[70vh] w-[92vw] max-w-md flex-col gap-3 overflow-y-auto no-scrollbar rounded-2xl border border-indigo-400/30 bg-slate-900/85 p-4 shadow-2xl shadow-black/50 backdrop-blur-md print:hidden'>
          {/* Header row: Garud badge, version counter, undo, minimize */}
          <div className='flex flex-wrap items-center gap-2'>
            <span className='animate-ai-glow inline-flex items-center gap-1.5 rounded-full border border-teal-400/40 bg-teal-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-teal-200'>
              🦅 Garud — The VyaparBot
            </span>
            <span className='inline-flex items-center rounded-full border border-indigo-400/40 bg-indigo-500/15 px-3 py-1 text-[11px] font-semibold text-indigo-200'>
              Draft v{version}
            </span>
            <div className='ml-auto flex items-center gap-2'>
              <button
                type='button'
                onClick={handleUndo}
                disabled={!canUndo}
                className='rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold text-white/75 transition-all duration-200 ease-out hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-40'
              >
                ↩ Undo
              </button>
              <button
                type='button'
                onClick={() => setOpen(false)}
                aria-label='Minimize Garud popover'
                className='rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-white/60 transition-all duration-200 ease-out hover:bg-white/10 hover:text-white'
              >
                ✕
              </button>
            </div>
          </div>

          {/* Transparency & counterfeit warning banner */}
          <div className='rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100 md:text-[13px]'>
            ⚠️{' '}
            <span className='font-semibold'>
              Garud drafted this from your uploaded resume &amp; target JD. Please review{' '}
            </span>
            <span className='rounded border border-amber-300/50 bg-amber-400/20 px-1 font-bold text-amber-200'>
              [VERIFY]
            </span>
            <span className='font-semibold'>
              {' '}tags and confirm all dates, metrics, and skills are truthful before exporting.
            </span>
          </div>

          {/* Backend warnings in a collapsible details strip */}
          {warnings.length > 0 && (
            <details className='group rounded-xl border border-white/10 bg-white/5 px-3.5 py-2'>
              <summary className='cursor-pointer select-none text-[11px] font-semibold uppercase tracking-widest text-white/50 group-open:text-amber-200'>
                ⚠ {warnings.length} AI warning{warnings.length > 1 ? 's' : ''} — tap to review
              </summary>
              <div className='mt-2 flex flex-wrap gap-1.5'>
                {warnings.map((warning, i) => (
                  <span
                    key={`${warning}-${i}`}
                    className='animate-pill-pop rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-100'
                  >
                    {warning}
                  </span>
                ))}
              </div>
            </details>
          )}

          {/* Iterative refinement prompt + quick chips */}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleRefine()
            }}
            className='flex flex-col gap-2'
          >
            <div className='flex flex-col gap-2 sm:flex-row'>
              <input
                type='text'
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                disabled={roundsReached || refining}
                placeholder={roundsReached
                  ? 'Refinement rounds complete — approve & finalize or edit fields directly.'
                  : "Tell Garud what to refine (e.g., 'Quantify project impact' or 'Emphasize SQL')..."}
                className='flex-1 rounded-xl border border-white/15 bg-slate-950/60 px-3.5 py-2 text-xs text-white outline-none transition-all duration-200 placeholder:text-white/35 focus:border-indigo-400/60 focus:bg-slate-950/80 disabled:opacity-50 md:text-[13px]'
              />
              <button
                type='submit'
                disabled={roundsReached || refining || !instruction.trim()}
                className='inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-400/50 bg-indigo-500/25 px-5 py-2 text-xs font-bold uppercase tracking-wider text-indigo-100 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-indigo-500/35 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 md:text-[13px]'
              >
                {refining ? (
                  <>
                    <span className='h-3.5 w-3.5 animate-spin rounded-full border-2 border-indigo-200/40 border-t-indigo-200' />
                    Refining…
                  </>
                ) : (
                  '✨ Refine'
                )}
              </button>
            </div>
            <div className='flex flex-wrap gap-1.5'>
              {QUICK_REFINEMENT_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type='button'
                  onClick={() => handleRefine(chip)}
                  disabled={roundsReached || refining}
                  className={chipCls}
                >
                  {chip}
                </button>
              ))}
            </div>
            {/* Phase 0 — bounded stop rule messaging */}
            {roundsReached && (
              <p className='rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 md:text-xs'>
                ✓ Draft converged (5/5 refinement rounds reached). Approve & Finalize or edit fields directly.
              </p>
            )}
            {showDiminishingTip && (
              <p className='rounded-lg border border-indigo-400/30 bg-indigo-500/10 px-3 py-1.5 text-[11px] font-semibold text-indigo-200 md:text-xs'>
                💡 Tip: Your CV is well-aligned—review [VERIFY] items and click Approve & Finalize.
              </p>
            )}
            {refineError && (
              <p className='rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-1.5 text-[11px] font-semibold text-rose-200 md:text-xs'>
                ⚠️ {refineError}
              </p>
            )}
          </form>

          {/* Approval gate */}
          <button
            type='button'
            onClick={handleApprove}
            className='w-full rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-emerald-100 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-emerald-500/30 hover:shadow-md active:scale-[0.98]'
          >
            ✓ Approve &amp; Finalize
          </button>
        </div>
      )}
    </>
  )
}

export default AICopilotBar