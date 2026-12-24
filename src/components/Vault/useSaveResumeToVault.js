// Purification — the shared "Save Resume" pipeline with ATOMIC FILE-LIKE
// semantics (true local-file behaviour backed by MongoDB):
//   • SAVE with an open file (active resumeId session) → PUT
//     /api/vault/resumes/{resumeId} overwrites that exact unit IN PLACE
//     ("Saved [title]" toast) — never a duplicate FIFO clone.
//   • SAVE with no open file (or SAVE AS) → prompts for a filename → POST
//     /api/vault/resumes creates a brand-new independent resumeId; the active
//     session switches to the new copy (Save As NEVER mutates the original).
//   • The active session lives in ./activeResumeStore.js (a module singleton),
//     so saving from /quick_craft or /create_resume always updates the SAME
//     atomic file unit across the handoffs.
//   • skipLabelPrompt: true — programmatic saves (the "Unsaved Changes"
//     blocker flow) skip the dialog and auto-name directly.
// Guest clicks get a sign-in warning; an empty resume is refused before the
// prompt ever opens; a 404 (unit deleted elsewhere) points the user to Save As.
import { useCallback, useRef, useState } from 'react'
import { toast } from 'react-toastify'
import Swal from 'sweetalert2'
import { useAuth } from '../Auth/AuthContext'
import { VAULT_RESUME_ENDPOINT, VAULT_RESUMES_ENDPOINT } from '../../config'
import { COMPACT_SWAL_CLASS, COMPACT_SWAL_WIDTH } from '../../swalCompact'
import { getActiveResume, setActiveResume } from './activeResumeStore'

// Blank-title fallback: "<latest role> · <date>" (role = the first experience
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

  // `mode: 'save'` (default) | 'save-as'. `resumeId`/`title` fall back to the
  // active session store, so callers only pass the payload + mode. Returns
  // { saved, resume: { resumeId, title } | null } so callers can track the
  // session if they want (the store is already updated on success).
  const saveResume = useCallback(
    async ({
      resumeData,
      template = 'classic',
      profileImage = '',
      sectionOrder = [],
      resumeId = '',
      title = '',
      mode = 'save',
      skipLabelPrompt = false,
    } = {}) => {
      if (savingRef.current) return { saved: false, resume: getActiveResume() }
      if (authStatus !== 'authenticated') {
        toast.warn('Sign in with Google to save resumes to your Master Vault.')
        return { saved: false, resume: getActiveResume() }
      }
      if (!hasContent(resumeData)) {
        toast.warn('Nothing to save yet — fill in the resume first.')
        return { saved: false, resume: getActiveResume() }
      }
      const current = getActiveResume()
      const targetId = String(resumeId || current?.resumeId || '').trim()
      const targetTitle = String(title || current?.title || '').trim()
      savingRef.current = true
      try {
        setSaving(true)
        const payload = {
          data: resumeData,
          template: template || 'classic',
          profileImage: profileImage || '',
          sectionOrder: Array.isArray(sectionOrder) ? sectionOrder : [],
        }
        // SAVE-AS — or SAVE with no open file → CREATE a brand-new atomic unit.
        if (mode === 'save-as' || !targetId) {
          let newTitle = targetTitle
          if (!newTitle && !skipLabelPrompt) {
            const { isConfirmed, value: labelInput } = await Swal.fire({
              title: mode === 'save-as'
                ? '<strong>Save As — new filename</strong>'
                : '<strong>Name this resume</strong>',
              input: 'text',
              inputPlaceholder: 'Filename (leave blank to auto-name)',
              inputAttributes: { maxlength: '60', autocapitalize: 'off', spellcheck: 'false' },
              icon: 'question',
              color: 'white',
              width: COMPACT_SWAL_WIDTH,
              customClass: COMPACT_SWAL_CLASS,
              showCancelButton: true,
              confirmButtonText: '<b>💾 Save</b>',
              cancelButtonText: '<b>Cancel</b>',
            })
            if (!isConfirmed) return { saved: false, resume: current }
            newTitle = String(labelInput || '').trim()
          }
          const response = await fetch(VAULT_RESUMES_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ title: newTitle, ...payload }),
          })
          const data = await response.json().catch(() => ({}))
          if (!response.ok) {
            throw new Error(data?.detail || `Save failed (HTTP ${response.status})`)
          }
          const resume = {
            resumeId: String(data?.resume?.id || ''),
            title: String(data?.resume?.title || newTitle || autoLabel(resumeData)),
          }
          if (resume.resumeId) setActiveResume(resume)
          // Immediate context sync — GET /api/vault refreshes AuthContext's
          // vault (buckets included) so Resume Storage renders the fresh count.
          await refreshVault?.()
          toast.success(`Saved ${resume.title}`)
          return { saved: true, resume }
        }

        // SAVE with an open file → atomic in-place overwrite (PUT) of the SAME
        // resumeId — payload + updatedAt refresh, no duplicate clone, title
        // preserved (renames ride the badge's inline rename / PATCH).
        const response = await fetch(VAULT_RESUME_ENDPOINT(targetId), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(payload),
        })
        const data = await response.json().catch(() => ({}))
        if (response.status === 404) {
          throw new Error(
            'This saved resume no longer exists — use Save As to create a fresh copy.'
          )
        }
        if (!response.ok) {
          throw new Error(data?.detail || `Save failed (HTTP ${response.status})`)
        }
        const resume = {
          resumeId: targetId,
          title: String(data?.resume?.title || targetTitle || autoLabel(resumeData)),
        }
        setActiveResume(resume)
        await refreshVault?.()
        toast.success(`Saved ${resume.title}`)
        return { saved: true, resume }
      } catch (error) {
        toast.error(error?.message || 'Could not save this resume to your Vault.')
        return { saved: false, resume: getActiveResume() }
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