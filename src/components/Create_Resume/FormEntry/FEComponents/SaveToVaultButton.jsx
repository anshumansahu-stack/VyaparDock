// Purification — "💾 Save Resume" (builder edition) with ATOMIC FILE
// semantics: with an open saved resume (the active resumeId session) Save
// overwrites that exact unit IN PLACE (PUT /api/vault/resumes/{resumeId} →
// "Saved [title]" toast); with no open file it prompts for a filename and
// creates a new unit (POST). "⧉ Save As" always creates a brand-new
// independent copy (new filename + new resumeId) and switches the active
// session to it — the original file is NEVER mutated. Rendered next to the
// PDF download in the builder's Stepper (final step) and in the /view_form
// top action bar; QuickCraft's toolbar buttons use the same hook. The
// backend enforces the max-10 newest-first cap (creates on a full bucket are
// rejected with an actionable 409 — never a silent FIFO eviction).
import { useContext, useState } from 'react'
import { DataContext } from '../../DataContext'
import { useSaveResumeToVault } from '../../../Vault/useSaveResumeToVault'
import { deriveSectionOrder } from '../../../QuickCraftWorkspace/canvasModel'
import { useGarudRequestsActive } from '../../../../utils/garudRequests'
import { allowClick } from '../../../../utils/clickGuard'

// The live builder state → the atomic-unit save payload (canonical draft +
// template + header image + derived section order).
const builderSavePayload = (methods, selectedTemplate) => {
  const values = methods?.getValues() || {}
  return {
    resumeData: values,
    template: selectedTemplate || 'classic',
    profileImage: typeof values.imageUrl === 'string' ? values.imageUrl : '',
    sectionOrder: deriveSectionOrder(values),
  }
}

const SaveToVaultButton = ({ className = '' }) => {
  const { methods, selectedTemplate } = useContext(DataContext) || {}
  const { saveResume, saving } = useSaveResumeToVault()
  // Guardrail 1 (FINAL v2.1) — locked while any per-entry Garud AI enhancement
  // (✨ Enhance with Garud / ✨ Enhance One-Liner) is in flight.
  const garudAiBusy = useGarudRequestsActive()
  const locked = saving || garudAiBusy

  const handleSave = () => {
    if (!allowClick('builder-save')) return
    if (locked) return
    saveResume({ ...builderSavePayload(methods, selectedTemplate), mode: 'save' })
  }

  return (
    <button
      type='button'
      onClick={handleSave}
      aria-disabled={locked ? 'true' : undefined}
      title={
        garudAiBusy
          ? 'Wait for Garud AI to finish processing'
          : 'Save this resume — with an open file it updates that exact unit in place; otherwise you name a new file (per-user storage cap)'
      }
      className={
        'inline-flex h-10 items-center gap-2 rounded-full border border-purple-300/50 bg-purple-500/25 px-4 text-xs md:text-sm font-semibold text-purple-100 shadow-md shadow-purple-950/30 transition-all duration-200 ease-out hover:bg-purple-500/40 hover:text-white ' +
        (locked ? 'cursor-not-allowed opacity-50 saturate-50' : 'cursor-pointer') +
        ' ' +
        className
      }
    >
      {saving ? (
        <>
          <span className='h-3 w-3 animate-spin rounded-full border-2 border-purple-200/40 border-t-purple-200' />
          Saving…
        </>
      ) : (
        // Phase 3 (Task 5) — renamed from "💾 Save Resume".
        '💾 Save Resume to Vault'
      )}
    </button>
  )
}

// "⧉ Save As" — prompts for a NEW filename and POSTs a brand-new independent
// resumeId copy; the active session switches to the copy (Save then edits the
// copy; the original file stays untouched).
export const SaveAsToVaultButton = ({ className = '' }) => {
  const { methods, selectedTemplate } = useContext(DataContext) || {}
  const { saveResume, saving } = useSaveResumeToVault()
  const garudAiBusy = useGarudRequestsActive()
  const locked = saving || garudAiBusy

  const handleSaveAs = () => {
    if (!allowClick('builder-save-as')) return
    if (locked) return
    saveResume({ ...builderSavePayload(methods, selectedTemplate), mode: 'save-as' })
  }

  return (
    <button
      type='button'
      onClick={handleSaveAs}
      aria-disabled={locked ? 'true' : undefined}
      title={
        garudAiBusy
          ? 'Wait for Garud AI to finish processing'
          : 'Create a brand-new independent copy (new filename + new resumeId)'
      }
      className={
        'inline-flex h-10 items-center gap-2 rounded-full border border-purple-300/35 bg-purple-500/10 px-4 text-xs md:text-sm font-semibold text-purple-200/90 transition-all duration-200 ease-out hover:bg-purple-500/25 hover:text-purple-100 ' +
        (locked ? 'cursor-not-allowed opacity-50 saturate-50' : 'cursor-pointer') +
        ' ' +
        className
      }
    >
      {/* Phase 3 (Task 5) — renamed from "⧉ Save As". */}
      ＋ New Save in Vault
    </button>
  )
}

// Phase 3 (Task 5) — the /view_form action-bar pair: ONE shared hook
// instance so BOTH buttons lock together (inline spinner on the pressed
// action) while any save — especially the "New Save in Vault" POST — is in
// flight. The Stepper keeps the two independent button components above.
export const ViewFormSaveActions = ({ className = '' }) => {
  const { methods, selectedTemplate } = useContext(DataContext) || {}
  const { saveResume, saving } = useSaveResumeToVault()
  const garudAiBusy = useGarudRequestsActive()
  const locked = saving || garudAiBusy
  // Which action is in flight (the inline spinner target).
  const [pressed, setPressed] = useState('')

  const run = (mode, actionKey, clickKey) => async () => {
    if (!allowClick(clickKey)) return
    if (locked) return
    setPressed(actionKey)
    try {
      await saveResume({ ...builderSavePayload(methods, selectedTemplate), mode })
    } finally {
      setPressed('')
    }
  }

  const saveHandler = run('save', 'save', 'builder-save')
  const newSaveHandler = run('save-as', 'new', 'builder-save-as')
  const buttonBase =
    'inline-flex h-10 items-center gap-2 rounded-full border px-4 text-xs md:text-sm font-semibold shadow-md shadow-purple-950/30 transition-all duration-200 ease-out '
  const lockedClasses = locked ? 'cursor-not-allowed opacity-50 saturate-50' : 'cursor-pointer'
  const spinner = (
    <span className='h-3 w-3 animate-spin rounded-full border-2 border-purple-200/40 border-t-purple-200' />
  )

  return (
    <div className={`inline-flex flex-wrap items-center gap-2 ${className}`}>
      <button
        type='button'
        onClick={saveHandler}
        aria-disabled={locked ? 'true' : undefined}
        title={
          garudAiBusy
            ? 'Wait for Garud AI to finish processing'
            : 'Save this resume — with an open file it updates that exact unit in place; otherwise you name a new file (per-user storage cap)'
        }
        className={
          buttonBase +
          'border-purple-300/50 bg-purple-500/25 text-purple-100 hover:bg-purple-500/40 hover:text-white ' +
          lockedClasses
        }
      >
        {pressed === 'save' ? (
          <>
            {spinner}
            Saving…
          </>
        ) : (
          '💾 Save Resume to Vault'
        )}
      </button>
      <button
        type='button'
        onClick={newSaveHandler}
        aria-disabled={locked ? 'true' : undefined}
        title={
          garudAiBusy
            ? 'Wait for Garud AI to finish processing'
            : 'Create a brand-new independent copy (new filename + new resumeId)'
        }
        className={
          buttonBase +
          'border-purple-300/35 bg-purple-500/10 text-purple-200/90 hover:bg-purple-500/25 hover:text-purple-100 ' +
          lockedClasses
        }
      >
        {pressed === 'new' ? (
          <>
            {spinner}
            Saving…
          </>
        ) : (
          '＋ New Save in Vault'
        )}
      </button>
    </div>
  )
}

export default SaveToVaultButton