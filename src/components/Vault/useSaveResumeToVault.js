// FINAL v2.1 — the shared "Save Resume" pipeline behind every Save Resume
// button (QuickCraft toolbar · the builder's Stepper + /view_form action bar
// via SaveToVaultButton): compact label prompt (blank falls back to a
// role/date AUTO-LABEL) → POST /api/vault/artifacts/resume (max-10 newest-
// first FIFO, label re-save refreshes in place) → refreshVault() so the
// Master Vault Resume Storage badge is correct the instant the user navigates
// to /vault (the stale-context 0/10 regression can never reappear) → a brief
// "Resume saved to Vault" toast. Guest clicks get a sign-in warning; an
// empty resume is refused before the prompt ever opens.
import { useCallback, useRef, useState } from 'react'
import { toast } from 'react-toastify'
import Swal from 'sweetalert2'
import { useAuth } from '../Auth/AuthContext'
import { VAULT_ARTIFACT_RESUME_ENDPOINT } from '../../config'
import { COMPACT_SWAL_CLASS, COMPACT_SWAL_WIDTH } from '../../swalCompact'

// Blank-label fallback: "<latest role> · <date>" (role = the first experience
// title, else the full name, else "Resume").
const autoLabel = (resumeData) => {
  const data = resumeData || {}
  const firstRole = String(data.experiences?.[0]?.jobtitle || '').trim()
  const fullName = [String(data.firstname || '').trim(), String(data.lastname || '').trim()]
    .filter(Boolean)
    .join(' ')
  const role = firstRole || fullName || 'Resume'
  const date = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
  return `${role} · ${date}`
}

// A resume counts as save-worthy only when it carries at least one non-empty
// field (an all-blank builder form / empty QuickCraft canvas is refused).
const hasContent = (resumeData) =>
  resumeData &&
  typeof resumeData === 'object' &&
  Object.values(resumeData).some((value) => {
    if (Array.isArray(value)) return value.length > 0
    if (typeof value === 'string') return value.trim().length > 0
    return false
  })

export const useSaveResumeToVault = () => {
  const { authStatus, refreshVault } = useAuth()
  const [saving, setSaving] = useState(false)
  // Ref-based re-entry lock — keeps saveResume's useCallback identity STABLE
  // across saving toggles (a churning identity would re-fire the /create_resume
  // "Unsaved Changes" blocker effect while a navigation is blocked mid-save).
  const savingRef = useRef(false)

  // `skipLabelPrompt: true` — programmatic saves (the "Unsaved Changes"
  // blocker flow) skip the dialog and auto-label directly.
  const saveResume = useCallback(
    async ({ resumeData, template, skipLabelPrompt = false } = {}) => {
      if (savingRef.current) return false
      if (authStatus !== 'authenticated') {
        toast.warn('Sign in with Google to save resumes to your Master Vault.')
        return false
      }
      if (!hasContent(resumeData)) {
        toast.warn('Nothing to save yet — fill in the resume first.')
        return false
      }

      savingRef.current = true
      try {
        let label = ''
        if (skipLabelPrompt) {
          label = autoLabel(resumeData)
        } else {
          // Compact label prompt — blank input falls back to the auto-label.
          const { isConfirmed, value: labelInput } = await Swal.fire({
            title: '<strong>Save Resume to Vault?</strong>',
            input: 'text',
            inputPlaceholder: 'Label (leave blank to auto-label)',
            inputAttributes: { maxlength: '60', autocapitalize: 'off', spellcheck: 'false' },
            icon: 'question',
            color: 'white',
            width: COMPACT_SWAL_WIDTH,
            customClass: COMPACT_SWAL_CLASS,
            showCancelButton: true,
            confirmButtonText: '<b>💾 Save</b>',
            cancelButtonText: '<b>Cancel</b>',
          })
          if (!isConfirmed) return false
          label = String(labelInput || '').trim() || autoLabel(resumeData)
        }

        setSaving(true)
        const response = await fetch(VAULT_ARTIFACT_RESUME_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            label,
            template: template || 'classic',
            resumeData,
          }),
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok) {
          throw new Error(data?.detail || `Save failed (HTTP ${response.status})`)
        }
        // Immediate context sync — GET /api/vault refreshes AuthContext's
        // vault (buckets included), so Resume Storage renders the fresh 1/10…
        // badge with zero stale state.
        await refreshVault?.()
        toast.success('Resume saved to Vault')
        return true
      } catch (error) {
        toast.error(error?.message || 'Could not save this resume to your Vault.')
        return false
      } finally {
        savingRef.current = false
        setSaving(false)
      }
    },
    [authStatus, refreshVault],
  )

  return { saveResume, saving }
}

export default useSaveResumeToVault