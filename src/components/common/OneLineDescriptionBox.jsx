// FINAL v2.1 — reusable ONE-LINER description box: a crisp single-line
// <input type="text"> (the exact TextEntry dark-form theme, including the
// RHF Controller + FormError contract) paired with an integrated
// ✨ Enhance One-Liner button. The button POSTs the entry to
// /api/resume/refine-entry (mode 'enhance_oneliner' — the backend's
// deterministic zero-hallucination guardrails sharpen phrasing/clarity in
// 1-2 crisp lines without inventing facts or numbers), shows a spinner +
// live elapsed/slow-buffer wait indicator while in flight, surfaces guardrail
// warnings in the shared floating-Garud notification inbox (Phase 2 — no more
// toast.warn popups), and reveals a subtle ↩ Undo link (bounded 5-step
// per-field stack) once an enhancement has been applied. Wired into Positions
// of Responsibility + Achievements & Certifications across /edit_resume AND
// /vault (User Info tab) so both pages share the identical UX.
//
// Two wiring modes, one component — the consumer owns EVERY field write
// through onRefined(patch), so aiStatus flips + any draft persistence stay
// with the page that owns the form system:
//   • RHF mode (/create_resume) — pass item + control + formState + validation
//     (exactly the TextEntry contract) plus getEntry/onRefined backed by
//     methods (setValue).
//   • Controlled mode (/vault) — pass value + onChange backed by the draft
//     state (setEntryField) plus getEntry/onRefined.
import { useId, useRef, useState } from 'react'
import { Controller } from 'react-hook-form'
import { toast } from 'react-toastify'
import FormError from '../Create_Resume/FormElements/FormAuxiliaries/FormError'
import { REFINE_ENTRY_ENDPOINT } from '../../config'
import {
  beginGarudRequest,
  endGarudRequest,
  notifyGarudFallback,
  startJdProcessingRequest,
} from '../../utils/garudRequests'
import { allowClick } from '../../utils/clickGuard'
// Phase 2 (Task 2/4) — live elapsed/slow-buffer wait indicator + the shared
// notification inbox (contract warnings become unread Garud-drawer items
// instead of blocking yellow toast.warn popups) — in /edit_resume AND /vault.
import GarudWaitIndicator from './GarudWaitIndicator'
import { pushGarudWarnings } from '../../utils/garudNotifications'

const MAX_HISTORY = 5

// The vault draft editor stores skill tags as ONE comma-separated string (and
// fresh entries carry a client-only _uid key); the refine endpoint expects the
// canonical array shape — the same conversion VaultEnhanceButton applies
// (POR/AOC entries carry no skill fields, but _uid must never ride the wire).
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

// Byte-identical to TextEntry's input classes (error variant included) — the
// one-liner box stays visually native to the existing dark form theme. No
// maxLength attribute: the RHF validation rules remain the SOLE cap (the exact
// pre-refactor contract).
const inputClasses = (hasError) =>
  'border-solid border h-8 w-full rounded-md p-2 text-white disabled:text-white/30 disabled:bg-transparent disabled:cursor-not-allowed disabled:placeholder:text-white/30 ' +
  (hasError
    ? 'border-red-600 bg-red-400/10 placeholder:text-red-400 ring-1 ring-red-600'
    : 'border-white bg-white/10 placeholder:text-gray-400')

const OneLineDescriptionBox = ({
  // --- controlled field (/vault mode) ---
  value = '',
  onChange,
  // --- RHF field (/create_resume mode) — mirrors the TextEntry contract ---
  item,
  control,
  formState,
  validation,
  // --- enhance wiring (POST /api/resume/refine-entry, enhance_oneliner) ---
  apiSection,
  fieldKey,
  getEntry,
  onRefined,
  // --- presentation ---
  label,
  placeholder = 'Describe it in one crisp line...',
  disabled = false,
  className = '',
}) => {
  const [busy, setBusy] = useState(false)
  const [past, setPast] = useState([]) // pre-enhancement values (≤ 5, newest last)
  // Per-INSTANCE spam-guard key (each entry's box is its own click window) —
  // useId is the purity-safe, stable per-instance primitive.
  const guardKey = useId()
  // Phase 2 (Task 2) — live elapsed-seconds / slow-network wait state +
  // Keep Waiting / Cancel controls for the in-flight refine request.
  const [wait, setWait] = useState(null)
  const controlsRef = useRef(null)

  const isRhf = Boolean(item && control)

  const handleEnhance = async () => {
    if (!allowClick(guardKey)) return
    if (busy || !apiSection || !fieldKey) return
    const entry = (typeof getEntry === 'function' ? getEntry() : null) || {}
    const previous = String(entry[fieldKey] ?? '')
    setBusy(true)
    // Guardrail 1 — the shared counter locks Save/Finalize/PDF app-wide
    // (/create_resume + /vault) while ANY Garud enhancement is in flight.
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
          body: JSON.stringify({
            section: apiSection,
            mode: 'enhance_oneliner',
            entry: toApiEntry(entry),
          }),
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
      if (refined === previous) {
        toast.info('Garud returned no changes for this entry.')
        return
      }
      // The consumer applies the patch (description + any aiStatus flip it
      // chooses to honour — the vault draft has no aiStatus gate).
      const patch = { [fieldKey]: refined }
      if (typeof entry.aiStatus === 'string' && entry.aiStatus !== 'accepted') {
        patch.aiStatus = 'accepted'
      }
      setPast((prev) => [...prev, previous].slice(-MAX_HISTORY))
      onRefined?.(patch)
      toast.success('✨ Garud sharpened this entry into a crisp one-liner')
      // Phase 2 — SUBTLE fallback status (deterministic local mode took over).
      notifyGarudFallback(data)
      // Phase 2 (Task 4) — contract warnings ride the floating-Garud
      // notification drawer as unread items (no blocking yellow toasts).
      pushGarudWarnings(data?.warnings, `Garud one-liner notes — ${apiSection}`)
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
    if (busy || past.length === 0) return
    const previous = past[past.length - 1]
    setPast((prev) => prev.slice(0, -1))
    onRefined?.({ [fieldKey]: previous })
    toast.info('Reverted the last AI change on this entry.')
  }

  return (
    <div className={'flex w-full flex-col gap-1 ' + className}>
      {label && <span className='text-xs text-white/60'>{label}</span>}
      <div className='flex w-full items-start gap-2'>
        <div className='flex w-full flex-col'>
          {isRhf ? (
            <Controller
              name={item}
              control={control}
              rules={validation || {}}
              render={({ field: rhfField, fieldState }) => {
                const hasGlobalErrors =
                  formState?.errors && Object.keys(formState.errors).length > 0
                const shouldShowError =
                  !!fieldState.error && (fieldState.isTouched || hasGlobalErrors)
                return (
                  <>
                    <input
                      type='text'
                      className={inputClasses(shouldShowError)}
                      value={rhfField.value ?? ''}
                      onChange={rhfField.onChange}
                      onBlur={rhfField.onBlur}
                      placeholder={placeholder}
                      disabled={disabled || busy}
                    />
                    {shouldShowError && <FormError name={item} errors={formState.errors} />}
                  </>
                )
              }}
            />
          ) : (
            <input
              type='text'
              className={inputClasses(false)}
              value={value}
              onChange={(event) => onChange?.(event.target.value)}
              placeholder={placeholder}
              disabled={disabled || busy}
            />
          )}
        </div>
        <div className='flex shrink-0 items-center gap-2 pt-1'>
          <button
            type='button'
            onClick={handleEnhance}
            disabled={busy || disabled}
            title='Sharpen this description into 1-2 crisp lines — every fact & number preserved'
            className='inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-teal-400/40 bg-teal-500/15 px-3 py-1.5 text-[11px] font-bold text-teal-200 transition-all duration-200 hover:-translate-y-0.5 hover:bg-teal-500/25 hover:text-teal-100 disabled:pointer-events-none disabled:opacity-50'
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
        </div>
      </div>
      {/* Phase 2 (Task 2) — live elapsed/slow-buffer indicator under the box
          while the one-liner enhancement is in flight (renders nothing idle). */}
      {busy && (
        <GarudWaitIndicator
          wait={wait}
          label='Sharpening this entry with Garud…'
          onKeepWaiting={() => controlsRef.current?.keepWaiting?.()}
          onCancel={() => controlsRef.current?.cancel?.()}
        />
      )}
    </div>
  )
}

export default OneLineDescriptionBox