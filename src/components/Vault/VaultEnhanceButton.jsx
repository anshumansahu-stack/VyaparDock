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
import { useId, useRef, useState } from 'react'
import { toast } from 'react-toastify'
import { REFINE_ENTRY_ENDPOINT } from '../../config'
import {
  beginGarudRequest,
  endGarudRequest,
  notifyGarudFallback,
  startJdProcessingRequest,
} from '../../utils/garudRequests'
import { allowClick } from '../../utils/clickGuard'
// Phase 2 (Task 2/4) — live elapsed/slow-buffer wait indicator + the shared
// notification inbox (contract warnings become unread Garud-drawer items).
import GarudWaitIndicator from '../common/GarudWaitIndicator'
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
  // Phase 2 (Task 2) — live elapsed-seconds / slow-network wait state +
  // Keep Waiting / Cancel controls for the in-flight refine request.
  const [wait, setWait] = useState(null)
  const controlsRef = useRef(null)

  const handleEnhance = async () => {
    if (!allowClick(guardKey)) return
    if (busy) return
    setBusy(true)
    // Guardrail 1 — the shared counter locks Save Vault while in flight.
    beginGarudRequest()
    // Phase 2 (Task 2) — ADAPTIVE wait: live elapsed counter + the progressive
    // "Slow network detected — retrying with Garud (Ns)…" state past 20s.
    setWait({ elapsed: 0, slow: false, keepWaiting: false })
    try {
      const { promise, cancel, keepWaiting } = startJdProcessingRequest(
        REFINE_ENTRY_ENDPOINT,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ section, mode, entry: toApiEntry(entry) }),
        },
        { onWait: setWait }
      )
      controlsRef.current = { cancel, keepWaiting }
      const response = await promise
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
        toast.info('Garud enhancement cancelled')
      } else {
        toast.error(error?.message || 'Something went wrong while enhancing this entry.')
      }
    } finally {
      controlsRef.current = null
      setWait(null)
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
      {/* Phase 2 (Task 2) — live elapsed/slow-buffer indicator while the
          enhancement is in flight (renders nothing idle). */}
      {busy && (
        <GarudWaitIndicator
          wait={wait}
          label='Enhancing with Garud…'
          onKeepWaiting={() => controlsRef.current?.keepWaiting?.()}
          onCancel={() => controlsRef.current?.cancel?.()}
        />
      )}
    </div>
  )
}

export default VaultEnhanceButton