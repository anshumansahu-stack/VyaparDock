// FINAL v2 — "💾 Save to Vault (Max 10)" — snapshots the LIVE form JSON +
// selected template into the Master Vault Resume Storage bucket
// (POST /api/vault/artifacts/resume). Rendered next to the PDF download in
// the builder's Stepper (final step) and the view_form top action bar. The
// backend enforces the max-10 newest-first FIFO cap; re-saving the same
// label refreshes the snapshot instead of duplicating it.
import { useContext, useState } from 'react'
import { toast } from 'react-toastify'
import { DataContext } from '../../DataContext'
import { useAuth } from '../../../Auth/AuthContext'
import { VAULT_ARTIFACT_RESUME_ENDPOINT } from '../../../../config'

const SaveToVaultButton = ({ className = '' }) => {
  const { methods, selectedTemplate } = useContext(DataContext) || {}
  const { authStatus } = useAuth()
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    if (saving || !methods) return
    if (authStatus !== 'authenticated') {
      toast.warn('Sign in with Google to save resumes to your Master Vault.')
      return
    }
    setSaving(true)
    try {
      const label = `Snapshot · ${new Date().toLocaleString()}`
      const response = await fetch(VAULT_ARTIFACT_RESUME_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          label,
          template: selectedTemplate || 'classic',
          resumeData: methods.getValues(),
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.detail || `Save failed (HTTP ${response.status})`)
      }
      const kept = Array.isArray(data?.savedResumes) ? data.savedResumes.length : 10
      toast.success(`Saved to Vault Resume Storage — ${kept}/10 snapshots kept`)
    } catch (error) {
      toast.error(error?.message || 'Could not save this resume to your Vault.')
    } finally {
      setSaving(false)
    }
  }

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
        '💾 Save to Vault (Max 10)'
      )}
    </button>
  )
}

export default SaveToVaultButton