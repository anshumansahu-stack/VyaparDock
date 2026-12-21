// FINAL v2 polish — "✨ Enhance with AI" / "✨ Enhance One-Liner" button for
// /vault entry cards. Reuses the Subphase 2E POST /api/resume/refine-entry
// endpoint (mode 'moderate' for the experiences/projects bullet organizer,
// 'enhance_oneliner' for the POR/AOC sharpener): the backend's deterministic
// zero-hallucination guardrails organize the user's own text into crisp ATS
// bullets — fabricated percentages stripped, new metrics flagged, out-of-stack
// project skills rejected — and nothing is invented.
// UX: per-button loading spinner, error toast, non-blocking guardrail warnings
// (toast.warn) and a one-click "↩ Undo" restoring the pre-enhancement text.
import { useId, useState } from 'react'
import { toast } from 'react-toastify'
import { REFINE_ENTRY_ENDPOINT } from '../../config'
import { beginGarudRequest, endGarudRequest } from '../../utils/garudRequests'
import { allowClick } from '../../utils/clickGuard'

// The draft editor stores skill tags as ONE comma-separated string; the refine
// endpoint expects the canonical array shape — convert before POSTing so the
// backend's project skill-stack guard validates against the REAL stack (and
// the client-only _uid key never rides the wire).
const toApiEntry = (entry) => {
  const apiEntry = { ...(entry || {}) }
  delete apiEntry._uid
  ;['skillstack', 'skillList'].forEach((key) => {
    const value = apiEntry[key]
    if (value !== undefined) {
      apiEntry[key] = Array.isArray(value)
        ? value
        : String(value || '')
            .split(',')
            .map((tag) => tag.trim())
            .filter(Boolean)
    }
  })
  return apiEntry
}

const VaultEnhanceButton = ({ section, fieldKey, mode, label, hint, entry, onApply }) => {
  const [busy, setBusy] = useState(false)
  const [undoValue, setUndoValue] = useState(null) // pre-enhancement text (null = no undo)
  // Per-INSTANCE spam-guard key (each entry card's button is its own window) —
  // useId is the purity-safe, stable per-instance primitive.
  const guardKey = useId()

  const handleEnhance = async () => {
    if (!allowClick(guardKey)) return
    if (busy) return
    setBusy(true)
    // Guardrail 1 — the shared counter locks Save Vault while in flight.
    beginGarudRequest()
    try {
      const response = await fetch(REFINE_ENTRY_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ section, mode, entry: toApiEntry(entry) }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.detail || `Enhancement failed (HTTP ${response.status})`)
      }
      const refined = data?.refinedEntry?.[fieldKey]
      if (typeof refined !== 'string' || !refined.trim()) {
        throw new Error('Garud returned an empty refinement for this entry.')
      }
      const previous = String(entry?.[fieldKey] ?? '')
      if (refined === previous) {
        toast.info('Garud returned no changes for this entry.')
        return
      }
      setUndoValue(previous)
      onApply(refined)
      toast.success(
        mode === 'enhance_oneliner'
          ? '✨ Garud sharpened this entry'
          : '✨ Garud organized your notes into ATS bullets'
      )
      const warnings = Array.isArray(data?.warnings)
        ? data.warnings.filter((warning) => typeof warning === 'string')
        : []
      warnings.forEach((warning) => toast.warn(`⚠️ ${warning}`))
    } catch (error) {
      toast.error(error?.message || 'Something went wrong while enhancing this entry.')
    } finally {
      endGarudRequest()
      setBusy(false)
    }
  }

  const handleUndo = () => {
    if (undoValue === null) return
    onApply(undoValue)
    setUndoValue(null)
    toast.info('Reverted the last AI enhancement.')
  }

  return (
    <div className='mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3'>
      <button
        type='button'
        onClick={handleEnhance}
        disabled={busy}
        title={hint}
        className='inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-teal-400/40 bg-teal-500/15 px-3 py-1.5 text-[11px] font-bold text-teal-200 transition-all duration-200 hover:-translate-y-0.5 hover:bg-teal-500/25 hover:text-teal-100 disabled:pointer-events-none disabled:opacity-50'
      >
        {busy ? (
          <>
            <span className='h-3 w-3 animate-spin rounded-full border-2 border-teal-200/40 border-t-teal-200' />
            Garud…
          </>
        ) : (
          label
        )}
      </button>
      {undoValue !== null && (
        <button
          type='button'
          onClick={handleUndo}
          title='Restore the pre-enhancement text'
          className='inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-white/70 transition-all duration-200 hover:bg-white/10 hover:text-white'
        >
          ↩ Undo
        </button>
      )}
      {hint && <span className='text-[10px] leading-snug text-white/40'>{hint}</span>}
    </div>
  )
}

export default VaultEnhanceButton