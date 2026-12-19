// FINAL v2.1 — "✨ Enhance One-Liner" (rendered directly beside the Description
// label of Positions of Responsibility + the description field of Achievements
// and Certifications in /create_resume). Replaces the old top-of-card
// refinement bar with ONE compact trigger: it POSTs { section, mode:
// 'enhance_oneliner', entry } to /api/resume/refine-entry, sharpening phrasing
// and clarity in 1–2 crisp lines while preserving the user's exact facts and
// numbers (the backend's zero-hallucination guardrails run for every mode).
// After an enhancement lands, a subtle inline "↩ Undo" link reverts it — the
// same bounded 5-step per-entry history as the Garud dropdown (Undo only;
// Redo lives in that menu). The trigger shows a spinner while in flight.
import { useContext, useState } from 'react'
import { toast } from 'react-toastify'
import { DataContext } from '../../DataContext'
import { REFINE_ENTRY_ENDPOINT } from '../../../../config'

const MAX_HISTORY = 5

const persistDraftCache = (methods) => {
  try {
    localStorage.setItem('vyapardock_resume_cache', JSON.stringify(methods.getValues()))
  } catch {
    // storage may be unavailable; ignore
  }
}

const EnhanceOneLinerButton = ({ apiSection, formSection, fieldKey, index }) => {
  const { methods } = useContext(DataContext) || {}
  const [busy, setBusy] = useState(false)
  const [past, setPast] = useState([]) // pre-enhancement snapshots (≤ 5, newest last)

  if (!methods) return null

  const fieldPath = `${formSection}.${index}.${fieldKey}`

  const handleEnhance = async () => {
    if (busy) return
    const entry = methods.getValues(`${formSection}.${index}`) || {}
    const previousValue = String(entry?.[fieldKey] ?? '')
    setBusy(true)
    try {
      const response = await fetch(REFINE_ENTRY_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ section: apiSection, mode: 'enhance_oneliner', entry }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.detail || `Enhancement failed (HTTP ${response.status})`)
      }
      const refinedValue = data?.refinedEntry?.[fieldKey]
      if (typeof refinedValue !== 'string' || !refinedValue.trim()) {
        throw new Error('Garud returned an empty refinement for this entry.')
      }
      if (refinedValue === previousValue) {
        toast.info('Garud returned no changes for this entry.')
        return
      }
      // Mark a Garud-reviewed entry as accepted so the aiStatus finalization
      // gate never blocks a user-initiated refinement (plain entries carry no
      // aiStatus — the gate only ever blocks 'pending'). Not history-tracked:
      // it is a one-way gate flag, not an AI copy change.
      if (typeof entry.aiStatus === 'string' && entry.aiStatus !== 'accepted') {
        methods.setValue(`${formSection}.${index}.aiStatus`, 'accepted', {
          shouldDirty: true,
          shouldTouch: true,
        })
      }
      // Bounded 5-step per-entry history (Undo walks back through it).
      setPast((prev) => [...prev, previousValue].slice(-MAX_HISTORY))
      methods.setValue(fieldPath, refinedValue, { shouldDirty: true, shouldTouch: true })
      persistDraftCache(methods)
      toast.success('✨ Garud sharpened this entry into a crisp one-liner')
      const warnings = Array.isArray(data?.warnings)
        ? data.warnings.filter((warning) => typeof warning === 'string')
        : []
      warnings.forEach((warning) => toast.warn(`⚠️ ${warning}`))
    } catch (error) {
      toast.error(error?.message || 'Something went wrong while enhancing this entry.')
    } finally {
      setBusy(false)
    }
  }

  const handleUndo = () => {
    if (busy || past.length === 0) return
    const previousValue = past[past.length - 1]
    setPast((prev) => prev.slice(0, -1))
    methods.setValue(fieldPath, previousValue, { shouldDirty: true, shouldTouch: true })
    persistDraftCache(methods)
    toast.info('Reverted the last AI change on this entry.')
  }

  return (
    <span className='no-print inline-flex items-center gap-2'>
      <button
        type='button'
        onClick={handleEnhance}
        disabled={busy}
        aria-label='Enhance this description into a one-liner with Garud'
        className='inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-teal-400/40 bg-teal-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-teal-200 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-teal-500/25 hover:text-teal-100 disabled:pointer-events-none disabled:opacity-50'
      >
        {busy ? (
          <>
            <span className='h-3 w-3 animate-spin rounded-full border-2 border-teal-200/40 border-t-teal-200' />
            Enhancing…
          </>
        ) : (
          '✨ Enhance One-Liner'
        )}
      </button>
      {past.length > 0 && (
        <button
          type='button'
          onClick={handleUndo}
          disabled={busy}
          title='Restore the pre-enhancement version of this description'
          className='cursor-pointer text-[10px] font-semibold uppercase tracking-wider text-white/40 underline decoration-white/20 underline-offset-2 transition-colors hover:text-white/80 disabled:pointer-events-none disabled:opacity-40'
        >
          ↩ Undo{past.length > 1 ? ` (${past.length})` : ''}
        </button>
      )}
    </span>
  )
}

export default EnhanceOneLinerButton