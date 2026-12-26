// FINAL v2 polish — "✨ Enhance with AI" / "✨ Enhance One-Liner" button for
// /vault entry cards. Reuses the Subphase 2E POST /api/resume/refine-entry
// endpoint (mode 'moderate' for the experiences/projects bullet organizer,
// 'enhance_oneliner' for the POR/AOC sharpener): the backend's deterministic
// zero-hallucination guardrails organize the user's own text into crisp ATS
// bullets — fabricated percentages stripped, new metrics flagged, out-of-stack
// project skills rejected — and nothing is invented.
// UX: per-button loading spinner + live elapsed/slow-buffer wait indicator
// (Phase 2), error toast, guardrail/contract warnings in the shared
// floating-Garud notification inbox (no more toast.warn popups) and a
// one-click "↩ Undo" restoring the pre-enhancement text.
import { useId, useState } from 'react'
import { toast } from 'react-toastify'
import { REFINE_ENTRY_ENDPOINT } from '../../config'
import {
  consumeGarudStopToast,
  notifyGarudFallback,
  startGarudTrackedRequest,
} from '../../utils/garudRequests'
import { allowClick } from '../../utils/clickGuard'
// Phase 6 (Task 5) — the inline elapsed/slow-buffer overlay is GONE: the
// in-flight status lives exclusively in the unified floating Garud dock
// (global telemetry store). The shared notification inbox stays.
import { pushGarudWarnings } from '../../utils/garudNotifications'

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
    // Phase 6 (Task 5) — CONCURRENT GUARD + global telemetry: duplicates are
    // blocked with the yellow "Garud is already working overtime!" warning
    // (null → abort before any local state change); the in-flight status
    // rides the unified floating Garud dock on /vault.
    const tracked = startGarudTrackedRequest(
      REFINE_ENTRY_ENDPOINT,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ section, mode, entry: toApiEntry(entry) }),
      },
      'Enhancing with Garud…'
    )
    if (!tracked) return
    setBusy(true)
    try {
      const response = await tracked.promise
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
      // Phase 2 — SUBTLE fallback status (deterministic local mode took over).
      notifyGarudFallback(data)
      // Phase 2 (Task 4) — contract warnings ride the floating-Garud
      // notification drawer as unread items (no blocking yellow toasts).
      pushGarudWarnings(data?.warnings, `Garud enhancement notes — ${section}`)
    } catch (error) {
      if (error?.isJdCancelled) {
        // Phase 6 (Task 5) — a floating-dock Stop already toasted
        // "Garud analysis stopped"; only a non-Stop cancel gets its own toast.
        if (!consumeGarudStopToast()) toast.info('Garud enhancement cancelled')
      } else {
        toast.error(error?.message || 'Something went wrong while enhancing this entry.')
      }
    } finally {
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
    <div className='mt-3 flex flex-col gap-2 border-t border-white/10 pt-3'>
      <div className='flex flex-wrap items-center gap-2'>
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
      {/* Phase 6 (Task 5) — the inline elapsed/slow-buffer indicator is
          REMOVED: the in-flight status lives exclusively in the unified
          floating Garud dock. */}
    </div>
  )
}

export default VaultEnhanceButton