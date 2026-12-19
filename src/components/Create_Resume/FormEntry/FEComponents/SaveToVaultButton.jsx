// FINAL v2.1 — "💾 Save Resume" (builder edition) — snapshots the LIVE form
// JSON + selected template into the Master Vault Resume Storage bucket via the
// SHARED useSaveResumeToVault pipeline (compact label prompt → POST
// /api/vault/artifacts/resume → refreshVault → "Resume saved to Vault" toast).
// Rendered next to the PDF download in the builder's Stepper (final step) and
// in the /view_form top action bar; QuickCraft's toolbar button uses the same
// hook with the assembled canvas draft. The backend enforces the max-10
// newest-first FIFO cap; re-saving the same label refreshes the snapshot.
import { useContext } from 'react'
import { DataContext } from '../../DataContext'
import { useSaveResumeToVault } from '../../../Vault/useSaveResumeToVault'

const SaveToVaultButton = ({ className = '' }) => {
  const { methods, selectedTemplate } = useContext(DataContext) || {}
  const { saveResume, saving } = useSaveResumeToVault()

  const handleSave = () =>
    saveResume({
      resumeData: methods?.getValues(),
      template: selectedTemplate || 'classic',
    })

  return (
    <button
      type='button'
      onClick={handleSave}
      disabled={saving}
      title='Snapshot this resume into Vault Resume Storage (max 10, newest first)'
      className={
        'inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-purple-300/50 bg-purple-500/25 px-4 text-xs md:text-sm font-semibold text-purple-100 shadow-md shadow-purple-950/30 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-purple-500/40 hover:text-white disabled:pointer-events-none disabled:opacity-50 ' +
        className
      }
    >
      {saving ? (
        <>
          <span className='h-4 w-4 animate-spin rounded-full border-2 border-purple-200/40 border-t-purple-200' />
          Saving…
        </>
      ) : (
        '💾 Save Resume'
      )}
    </button>
  )
}

export default SaveToVaultButton