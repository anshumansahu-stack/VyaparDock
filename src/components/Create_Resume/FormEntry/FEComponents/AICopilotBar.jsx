import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'react-toastify'
import { GENERATE_RESUME_DRAFT_ENDPOINT } from '../../../../config'
import { readStoredResults } from '../../../Karman_o_meter/ROMContext'
import { normalizeAiDraft, stripVerifyMarkers } from './aiDraftUtils'

const QUICK_REFINEMENT_CHIPS = [
  'Quantify impact with metrics',
  'Integrate missing JD keywords',
  'Make bullets sharper & concise',
]

// ---------------------------------------------------------------------------
// AI Resume Studio Bar — rendered at the top of CreateResume.jsx while an
// AI-drafted CV is active (aiDraftMeta.active === true). Owns:
//   1. the transparency / counterfeit warning banner + backend warnings,
//   2. the version stack (draftHistory) with Undo / Previous Version,
//   3. the iterative refinement prompt + quick chips (POST /generate-resume-draft),
//   4. the "Approve & Finalize" gate that strips [VERIFY] tags and routes to
//      /create_resume/view_form.
// PagePreview stays in sync automatically because every mutation goes through
// methods.reset(), which re-renders methods.watch() (liveData).
// ---------------------------------------------------------------------------
const AICopilotBar = ({ methods, aiDraftMeta, setAiDraftMeta, draftHistory, setDraftHistory }) => {
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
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
    const refinementInstruction = (typeof preset === 'string' ? preset : instruction).trim()
    if (!refinementInstruction || refining) return
    setRefineError(null)

    if (!resumeText.trim()) {
      setRefineError(
        'The extracted resume text is unavailable, so the AI bot cannot refine this draft. You can still edit manually or approve.'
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
      toast.success('AI refined your CV draft')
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
  // CV, deactivate the studio and jump to the final view/print page.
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
    toast.success('CV approved and finalized — review and export your PDF.')
    navigate('/create_resume/view_form')
  }

  const chipCls =
    'rounded-full border border-indigo-400/40 bg-indigo-500/15 px-3 py-1 text-[11px] font-semibold text-indigo-200 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-indigo-500/25 disabled:pointer-events-none disabled:opacity-50'

  return (
    <div className='w-[92%] mb-3 rounded-2xl border border-indigo-400/30 bg-slate-900/70 shadow-xl shadow-black/30 backdrop-blur-md print:hidden'>
      {/* Header row: studio badge, version counter, undo, collapse, approve */}
      <div className='flex flex-wrap items-center gap-2 px-4 py-2.5'>
        <span className='animate-ai-glow inline-flex items-center gap-1.5 rounded-full border border-teal-400/40 bg-teal-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-teal-200'>
          🤖 AI Studio
        </span>
        <span className='inline-flex items-center rounded-full border border-indigo-400/40 bg-indigo-500/15 px-3 py-1 text-[11px] font-semibold text-indigo-200'>
          Draft v{version}
        </span>
        <button
          type='button'
          onClick={handleUndo}
          disabled={!canUndo}
          className='rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold text-white/75 transition-all duration-200 ease-out hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-40'
        >
          ↩ Undo / Previous Version
        </button>
        <button
          type='button'
          onClick={() => setCollapsed((v) => !v)}
          className='rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold text-white/75 transition-all duration-200 ease-out hover:bg-white/10 hover:text-white'
        >
          {collapsed ? '▸ Expand' : '▾ Collapse'}
        </button>
        <button
          type='button'
          onClick={handleApprove}
          className='ml-auto rounded-full border border-emerald-400/50 bg-emerald-500/20 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-100 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-emerald-500/30 hover:shadow-md active:scale-[0.98]'
        >
          ✓ Approve &amp; Finalize
        </button>
      </div>

      {!collapsed && (
        <div className='flex flex-col gap-3 border-t border-white/10 px-4 py-3'>
          {/* Transparency & counterfeit warning banner */}
          <div className='rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100 md:text-[13px]'>
            ⚠️{' '}
            <span className='font-semibold'>
              AI-drafted from your uploaded resume &amp; target JD. Please review{' '}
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
                disabled={refining}
                placeholder="Tell AI what to refine (e.g., 'Quantify project impact' or 'Emphasize SQL')..."
                className='flex-1 rounded-xl border border-white/15 bg-slate-950/60 px-3.5 py-2 text-xs text-white outline-none transition-all duration-200 placeholder:text-white/35 focus:border-indigo-400/60 focus:bg-slate-950/80 disabled:opacity-50 md:text-[13px]'
              />
              <button
                type='submit'
                disabled={refining || !instruction.trim()}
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
                  disabled={refining}
                  className={chipCls}
                >
                  {chip}
                </button>
              ))}
            </div>
            {refineError && (
              <p className='rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-1.5 text-[11px] font-semibold text-rose-200 md:text-xs'>
                ⚠️ {refineError}
              </p>
            )}
          </form>
        </div>
      )}
    </div>
  )
}

export default AICopilotBar


