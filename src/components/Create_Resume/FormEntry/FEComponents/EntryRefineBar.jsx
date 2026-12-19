// Subphase 2E — compact, non-intrusive per-entry AI refinement action bar
// (rendered inside EVERY entry card of the /create_resume stepper forms).
//
//   • Education / Professional Experience / Projects → 3 buttons per entry:
//     Detailed | Moderate | Brief (POSTed as section+mode to
//     POST /api/resume/refine-entry).
//   • Technical Skills / Positions of Responsibility / AOC → 1 button per
//     entry: Enhance One-Liner.
//
// UX & state rules: only THAT entry's buttons disable while its request is in
// flight (per-entry spinner); the backend's guardrail-validated refinedEntry is
// applied surgically (diff-only setValue — skill lists re-run through
// sanitizeSkillTagList, a Garud 'pending' entry is marked 'accepted' so the
// aiStatus finalization gate never blocks a user-initiated refinement); a
// non-blocking success toast confirms and any backend guardrail warnings ride
// toast.warn; an inline "↩ Undo Refinement" button restores the pre-refinement
// snapshot of every changed key in one click (the snapshot also covers the
// aiStatus flip). The local draft cache is kept in sync like every other
// mutation does.
import { useContext, useState } from 'react'
import { toast } from 'react-toastify'
import { DataContext } from '../../DataContext'
import { REFINE_ENTRY_ENDPOINT } from '../../../../config'
import { sanitizeSkillTagList } from '../../utils/tagUtils'

const MODE_BUTTONS = {
  triple: [
    {
      id: 'detailed',
      label: 'Detailed',
      title: 'Expand into 3-4 crisp ATS bullets — existing facts only (zero hallucination)',
    },
    {
      id: 'moderate',
      label: 'Moderate',
      title: 'Balanced 2-3 bullet ATS version — all concrete facts & numbers preserved',
    },
    {
      id: 'brief',
      label: 'Brief',
      title: 'Tight 1-2 bullet high-impact summary — core outcomes + existing tech terms',
    },
  ],
  oneliner: [
    {
      id: 'enhance_oneliner',
      label: 'Enhance One-Liner',
      title: 'Sharpen into 1-2 crisp lines — strong verbs, clarity, facts untouched',
    },
  ],
}

// Keys whose values are skill-tag arrays — always re-sanitized on apply.
const SKILL_KEYS = new Set(['skillList', 'skillstack'])

const persistDraftCache = (methods) => {
  try {
    localStorage.setItem('vyapardock_resume_cache', JSON.stringify(methods.getValues()))
  } catch {
    // storage may be unavailable; ignore
  }
}

const EntryRefineBar = ({ apiSection, formSection, index, variant = 'triple' }) => {
  const { methods } = useContext(DataContext) || {}
  const [busyMode, setBusyMode] = useState(null)
  const [undoSnapshot, setUndoSnapshot] = useState(null)

  if (!methods) return null
  const buttons = MODE_BUTTONS[variant] || MODE_BUTTONS.triple

  const handleRefine = async (mode) => {
    if (busyMode) return
    const previousEntry = methods.getValues(`${formSection}.${index}`) || {}
    setBusyMode(mode)
    try {
      const response = await fetch(REFINE_ENTRY_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ section: apiSection, mode, entry: previousEntry }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.detail || `Refinement failed (HTTP ${response.status})`)
      }
      const refinedEntry = data?.refinedEntry
      if (!refinedEntry || typeof refinedEntry !== 'object') {
        throw new Error('Garud returned an empty refinement for this entry.')
      }

      // Surgical diff-apply: ONLY changed keys are written (and snapshotted for
      // the one-click undo). Skill lists re-run through sanitizeSkillTagList.
      const changes = {}
      Object.entries(refinedEntry).forEach(([key, value]) => {
        const previousValue = previousEntry[key]
        const identical =
          value !== null && typeof value === 'object'
            ? JSON.stringify(previousValue) === JSON.stringify(value)
            : previousValue === value
        if (!identical) changes[key] = previousValue
      })
      // Mark a Garud-reviewed entry as accepted so the finalization gate never
      // blocks a user-initiated refinement (plain entries carry no aiStatus —
      // the gate only ever blocks 'pending').
      if (
        typeof previousEntry.aiStatus === 'string' &&
        previousEntry.aiStatus !== 'accepted'
      ) {
        changes.aiStatus = previousEntry.aiStatus
      }
      if (Object.keys(changes).length === 0) {
        toast.info('Garud returned no changes for this entry.')
        return
      }
      Object.keys(changes).forEach((key) => {
        const nextValue = SKILL_KEYS.has(key)
          ? sanitizeSkillTagList(refinedEntry[key])
          : refinedEntry[key]
        methods.setValue(`${formSection}.${index}.${key}`, nextValue, {
          shouldDirty: true,
          shouldTouch: true,
        })
      })
      // Keep the local cache in sync, like every other mutation does.
      persistDraftCache(methods)
      setUndoSnapshot(changes)
      toast.success('✨ Garud refined this entry')
      const warnings = Array.isArray(data?.warnings)
        ? data.warnings.filter((warning) => typeof warning === 'string')
        : []
      warnings.forEach((warning) => toast.warn(`⚠️ ${warning}`))
    } catch (error) {
      toast.error(error?.message || 'Something went wrong while refining this entry.')
    } finally {
      setBusyMode(null)
    }
  }

  const handleUndo = () => {
    if (!undoSnapshot) return
    Object.entries(undoSnapshot).forEach(([key, previousValue]) => {
      methods.setValue(`${formSection}.${index}.${key}`, previousValue, {
        shouldDirty: true,
        shouldTouch: true,
      })
    })
    persistDraftCache(methods)
    setUndoSnapshot(null)
    toast.info('Reverted the last AI refinement.')
  }

  return (
    <div className='no-print mb-1 flex flex-wrap items-center gap-1.5 border-b border-white/10 pb-2'>
      <span className='text-[10px] font-bold uppercase tracking-[0.16em] text-teal-200/70'>
        ✨ AI Refine
      </span>
      {buttons.map((button) => (
        <button
          key={button.id}
          type='button'
          title={button.title}
          disabled={Boolean(busyMode)}
          onClick={() => handleRefine(button.id)}
          className='inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-teal-400/40 bg-teal-500/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-teal-200 transition-all duration-200 hover:-translate-y-0.5 hover:bg-teal-500/25 hover:text-teal-100 disabled:pointer-events-none disabled:opacity-50'
        >
          {busyMode === button.id ? (
            <>
              <span className='h-2.5 w-2.5 animate-spin rounded-full border-2 border-teal-200/40 border-t-teal-200' />
              {button.label}…
            </>
          ) : (
            button.label
          )}
        </button>
      ))}
      {undoSnapshot && (
        <button
          type='button'
          onClick={handleUndo}
          title='Restore the pre-refinement version of this entry'
          className='inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white/70 transition-all duration-200 hover:bg-white/10 hover:text-white'
        >
          ↩ Undo Refinement
        </button>
      )}
    </div>
  )
}

export default EntryRefineBar