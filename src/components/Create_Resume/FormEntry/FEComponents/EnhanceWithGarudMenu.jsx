// FINAL v2.1 — "✨ Enhance with Garud ▾" compact dropdown (rendered directly
// beside the Job Description / Project Description label in /create_resume).
// Replaces the old top-of-card "AI Refine: Detailed | Moderate | Brief" bar
// with ONE clean trigger + a crisp dark menu holding SIX actions in this exact
// order:
//
//   1. ↶ Undo        — steps backward through up to the last 5 AI changes on
//                      THIS entry (muted + disabled when the stack is empty,
//                      subtle step count e.g. "Undo (2)" when it is not)
//   2. ↷ Redo        — steps forward through undone AI changes on THIS entry
//   3. Brief         — condense into a tight, high-impact 1–2 bullet summary
//   4. Detailed      — expand into 3–4 crisp ATS bullets (verified facts only)
//   5. Technical     — sharpen terminology using only skills/tools already in
//                      the entry (zero hallucinated skills)
//   6. Plain & Clear — simplify jargon into recruiter-friendly impact statements
//
// Actions 3–6 POST { section, mode, entry } to /api/resume/refine-entry; the
// backend's zero-hallucination guardrails strip fabricated percentages, flag
// new metrics and reject out-of-stack project skills for EVERY mode. Per-entry
// bounded 5-step undo/redo: each successful enhancement pushes the
// pre-enhancement description onto `past` (oldest dropped past 5) and CLEARS
// `future`; Undo/Redo move values between the stacks. The menu closes on every
// selection; the trigger shows a spinner and locks the menu while in flight.
import { useContext, useEffect, useId, useRef, useState } from 'react'
import { toast } from 'react-toastify'
import { DataContext } from '../../DataContext'
import { REFINE_ENTRY_ENDPOINT } from '../../../../config'
import {
  beginGarudRequest,
  endGarudRequest,
  notifyGarudFallback,
  startJdProcessingRequest,
} from '../../../../utils/garudRequests'
import { allowClick } from '../../../../utils/clickGuard'
// Phase 2 (Task 2/4) — live elapsed/slow-buffer wait indicator + the shared
// notification inbox (contract warnings become unread drawer items instead of
// blocking yellow toast.warn popups).
import GarudWaitIndicator from '../../../common/GarudWaitIndicator'
import { pushGarudWarnings } from '../../../../utils/garudNotifications'

const MAX_HISTORY = 5

// The four Garud actions — array order IS the menu order (right after Undo/Redo).
const ENHANCE_ACTIONS = [
  {
    id: 'brief',
    label: 'Brief',
    hint: 'Condense into a tight, high-impact 1–2 bullet summary without inventing facts.',
    toast: 'condensed this entry into a tight summary',
  },
  {
    id: 'detailed',
    label: 'Detailed',
    hint: 'Expand cleanly into 3–4 crisp ATS bullets using only verified facts in the entry.',
    toast: 'expanded this entry into detailed ATS bullets',
  },
  {
    id: 'technical',
    label: 'Technical',
    hint: 'Sharpen engineering terminology using only skills/tools already present in the entry (zero hallucinated skills).',
    toast: 'sharpened the technical precision of this entry',
  },
  {
    id: 'plain_clear',
    label: 'Plain & Clear',
    hint: 'Simplify dense jargon into clear, recruiter-friendly impact statements without losing concrete facts or numbers.',
    toast: 'simplified this entry into plain, clear language',
  },
]

const EnhanceWithGarudMenu = ({ apiSection, formSection, fieldKey, index }) => {
  const { methods } = useContext(DataContext) || {}
  const [open, setOpen] = useState(false)
  const [busyMode, setBusyMode] = useState(null)
  const [past, setPast] = useState([]) // pre-enhancement description snapshots (≤ 5)
  const [future, setFuture] = useState([]) // undone snapshots (cleared on new enhance)
  const containerRef = useRef(null)
  // Phase 2 (Task 2) — live elapsed-seconds / slow-network wait state for the
  // in-flight refine request (startJdProcessingRequest onWait ticker) + the
  // Keep Waiting / Cancel controls it exposes.
  const [wait, setWait] = useState(null)
  const controlsRef = useRef(null)
  // Per-INSTANCE spam-guard key (each entry's menu is its own click window) —
  // useId is the purity-safe, stable per-instance primitive.
  const guardKey = useId()

  // Close on outside click / tap (event-handler setState only — the
  // react-hooks/set-state-in-effect rule never fires).
  useEffect(() => {
    if (!open) return undefined
    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('touchstart', handlePointerDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('touchstart', handlePointerDown)
    }
  }, [open])

  if (!methods) return null

  const fieldPath = `${formSection}.${index}.${fieldKey}`

  const writeValue = (value) => {
    methods.setValue(fieldPath, value, { shouldDirty: true, shouldTouch: true })
  }

  // --- 1/2. Undo / Redo over the bounded 5-step per-entry history -----------
  const handleUndo = () => {
    if (busyMode || past.length === 0) return
    const currentValue = methods.getValues(fieldPath)
    const previousValue = past[past.length - 1]
    setPast((prev) => prev.slice(0, -1))
    setFuture((prev) => [...prev, currentValue].slice(-MAX_HISTORY))
    writeValue(previousValue)
    setOpen(false)
    toast.info('Reverted the last AI change on this entry.')
  }

  const handleRedo = () => {
    if (busyMode || future.length === 0) return
    const currentValue = methods.getValues(fieldPath)
    const nextValue = future[future.length - 1]
    setFuture((prev) => prev.slice(0, -1))
    setPast((prev) => [...prev, currentValue].slice(-MAX_HISTORY))
    writeValue(nextValue)
    setOpen(false)
    toast.info('Re-applied the AI change on this entry.')
  }

  // --- 3–6. The four Garud enhancement actions ------------------------------
  const runEnhance = async (action) => {
    if (!allowClick(`${guardKey}-${action.id}`)) return
    if (busyMode) return
    const entry = methods.getValues(`${formSection}.${index}`) || {}
    const previousValue = String(entry?.[fieldKey] ?? '')
    setBusyMode(action.id)
    setOpen(false) // close cleanly upon selection
    // Guardrail 1 — the shared counter locks Save/Finalize/PDF app-wide.
    beginGarudRequest()
    // Phase 2 (Task 2) — ADAPTIVE wait: the request runs without a hard cutoff
    // while the indicator below shows the LIVE elapsed-seconds counter; past
    // 20s it flips to the "Slow network detected — retrying with Garud (Ns)…"
    // buffering state with Keep Waiting / Cancel controls.
    setWait({ elapsed: 0, slow: false, keepWaiting: false })
    try {
      const { promise, cancel, keepWaiting } = startJdProcessingRequest(
        REFINE_ENTRY_ENDPOINT,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ section: apiSection, mode: action.id, entry }),
        },
        { onWait: setWait }
      )
      controlsRef.current = { cancel, keepWaiting }
      const response = await promise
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
      // Bounded 5-step history: snapshot the pre-enhancement description and
      // clear the redo stack (a new enhancement always invalidates it).
      setPast((prev) => [...prev, previousValue].slice(-MAX_HISTORY))
      setFuture([])
      writeValue(refinedValue)
      toast.success(`✨ Garud ${action.toast}`)
      // Phase 2 — SUBTLE fallback status: the backend's deterministic local
      // fallback took over (gateway exhausted) → one calm info toast.
      notifyGarudFallback(data)
      // Phase 2 (Task 4) — the contract warnings (e.g. "The refined
      // experiences text has 1 bullet(s)…") ride the FLOATING GARUD
      // notification drawer as unread items — the blocking yellow toast.warn
      // popups are gone.
      pushGarudWarnings(data?.warnings, `Garud refinement notes — ${apiSection}`)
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
      setBusyMode(null)
    }
  }

  const busyAction = ENHANCE_ACTIONS.find((action) => action.id === busyMode)

  return (
    <div ref={containerRef} className='no-print relative inline-flex'>
      <button
        type='button'
        onClick={() => {
          if (!busyMode) setOpen((prev) => !prev)
        }}
        disabled={Boolean(busyMode)}
        aria-haspopup='true'
        aria-expanded={open}
        aria-label='Enhance this description with Garud'
        className='inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-teal-400/40 bg-teal-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-teal-200 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-teal-500/25 hover:text-teal-100 disabled:pointer-events-none disabled:opacity-50'
      >
        {busyMode ? (
          <>
            <span className='h-3 w-3 animate-spin rounded-full border-2 border-teal-200/40 border-t-teal-200' />
            {busyAction ? busyAction.label : 'Garud'}…
          </>
        ) : (
          <>
            ✨ Enhance with Garud <span aria-hidden='true' className='text-[9px]'>▾</span>
          </>
        )}
      </button>

      {open && (
        <div
          role='menu'
          aria-label='Garud enhancement actions'
          className='animate-scale-in absolute right-0 top-full z-40 mt-2 w-80 overflow-hidden rounded-2xl border border-white/10 bg-slate-900/95 p-1.5 shadow-2xl shadow-black/60 backdrop-blur-md'
        >
          <button
            type='button'
            role='menuitem'
            disabled={past.length === 0 || Boolean(busyMode)}
            onClick={handleUndo}
            title='Step backward through up to the last 5 AI changes on this entry'
            className='flex w-full cursor-pointer items-center rounded-xl px-3 py-2 text-left text-xs font-bold text-white/80 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent'
          >
            ↶ Undo{past.length > 0 ? ` (${past.length})` : ''}
          </button>
          <button
            type='button'
            role='menuitem'
            disabled={future.length === 0 || Boolean(busyMode)}
            onClick={handleRedo}
            title='Step forward through undone AI changes on this entry'
            className='flex w-full cursor-pointer items-center rounded-xl px-3 py-2 text-left text-xs font-bold text-white/80 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent'
          >
            ↷ Redo{future.length > 0 ? ` (${future.length})` : ''}
          </button>
          <div className='my-1 border-t border-white/10' />
          {ENHANCE_ACTIONS.map((action) => (
            <button
              key={action.id}
              type='button'
              role='menuitem'
              disabled={Boolean(busyMode)}
              onClick={() => runEnhance(action)}
              className='flex w-full cursor-pointer flex-col gap-0.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent'
            >
              <span className='text-xs font-bold text-teal-200'>
                {busyMode === action.id ? `${action.label}…` : action.label}
              </span>
              <span className='text-[10px] leading-snug text-white/45'>{action.hint}</span>
            </button>
          ))}
        </div>
      )}

      {/* Phase 2 (Task 2) — live elapsed/slow-buffer indicator anchored under
          the trigger while the refinement is in flight (the menu itself
          closes on selection). Renders nothing when idle. */}
      {busyMode && (
        <div className='no-print absolute right-0 top-full z-40 mt-2 w-80'>
          <GarudWaitIndicator
            wait={wait}
            label={`Garud is ${busyAction ? busyAction.label.toLowerCase() : 'refining'} this entry…`}
            onKeepWaiting={() => controlsRef.current?.keepWaiting?.()}
            onCancel={() => controlsRef.current?.cancel?.()}
          />
        </div>
      )}
    </div>
  )
}

export default EnhanceWithGarudMenu