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
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'react-toastify'
import Swal from 'sweetalert2'
import { useAuth } from '../Auth/AuthContext'
import { VAULT_RESUME_ENDPOINT, VAULT_RESUMES_ENDPOINT } from '../../config'
// SESSION-TOKEN — credentials 'include' + Authorization: Bearer fallback.
import { authFetch } from '../../utils/authToken'
import { COMPACT_SWAL_CLASS, COMPACT_SWAL_WIDTH } from '../../swalCompact'
import { getActiveResume, markResumeSaved, setActiveResume } from './activeResumeStore'

// Phase 3 (Task 3) — order-insensitive canonical JSON for the identical-
// snapshot comparison (the live form's key order and the Mongo round-tripped
// payload's key order can differ; sorting object keys makes the identity
// check exact without false negatives).
// Phase 6C (Task 1) — EXPORTED: the /edit_resume "Unsaved Changes" blocker
// hashes the live form with the SAME function and compares it against the
// persisted unit's saved-snapshot key (activeResumeStore) — byte-identical
// → the file is saved, no stray modal.
export const stableKey = (value) => {
  if (Array.isArray(value)) return `[${value.map(stableKey).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${key}:${stableKey(value[key])}`)
      .join(',')}}`
  }
  return JSON.stringify(value ?? null)
}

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
  const { authStatus, refreshVault, vault, maxStorageLimit } = useAuth()
  const [saving, setSaving] = useState(false)
  // Ref-based re-entry lock — keeps saveResume's useCallback identity STABLE
  // across saving toggles (a churning identity would re-fire the /create_resume
  // "Unsaved Changes" blocker effect while a navigation is blocked mid-save).
  const savingRef = useRef(false)
  // Phase 3 (Tasks 2/3) — the per-user storage cap + current savedResumes are
  // read through a ref so saveResume's useCallback identity stays STABLE (the
  // contract above) while still seeing fresh values at call time.
  const storageRef = useRef({ limit: 10, savedResumes: [] })
  useEffect(() => {
    const limit =
      Number.isFinite(Number(maxStorageLimit)) && Number(maxStorageLimit) >= 1
        ? Math.floor(Number(maxStorageLimit))
        : 10
    storageRef.current = {
      limit,
      savedResumes: Array.isArray(vault?.savedResumes) ? vault.savedResumes : [],
    }
  }, [vault, maxStorageLimit])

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
          const { limit: storageLimit, savedResumes } = storageRef.current
          // Phase 3 (Task 2) — EXPLICIT full-storage gate: "New Save in
          // Vault" is refused with a clear warning when the bucket is at the
          // per-user maxStorageLimit (NO silent FIFO overwrite of an existing
          // file). "Save Resume to Vault" in-place PUTs stay allowed at the
          // cap; the server's 409 remains the authoritative backstop.
          if (savedResumes.length >= storageLimit) {
            await Swal.fire({
              title: '<strong>Vault Resume Storage is full</strong>',
              html: `You've used <b>all ${storageLimit}</b> resume slot${storageLimit === 1 ? '' : 's'}.<br/><br/>Delete a saved resume (📄 Resume Storage → 🗑 Delete), or open a file and use <b>Save Resume to Vault</b> to overwrite it in place.`,
              icon: 'warning',
              color: 'white',
              width: COMPACT_SWAL_WIDTH,
              customClass: COMPACT_SWAL_CLASS,
              confirmButtonText: '<b>Got it</b>',
              confirmButtonColor: '#ea580c',
            })
            return { saved: false, resume: current }
          }
          // Phase 3 (Task 3) — redundant-payload warning: an IDENTICAL
          // snapshot (same payload + template, order-insensitive) already
          // lives in Vault Storage → confirm before creating the duplicate.
          const payloadKey = stableKey({
            data: resumeData,
            template: template || 'classic',
          })
          const identical = savedResumes.find((item) => {
            const itemData = item?.data || item?.resumeData || {}
            return (
              stableKey({ data: itemData, template: item?.template || 'classic' }) === payloadKey
            )
          })
          if (identical) {
            const identicalTitle = String(identical?.title || identical?.label || 'a saved resume')
            const { isConfirmed: duplicateConfirmed } = await Swal.fire({
              title: '<strong>Identical snapshot already saved</strong>',
              html: `"<b>${identicalTitle}</b>" already holds this exact resume + template.<br/><br/>Create a duplicate copy anyway?`,
              icon: 'question',
              color: 'white',
              width: COMPACT_SWAL_WIDTH,
              customClass: COMPACT_SWAL_CLASS,
              showCancelButton: true,
              confirmButtonText: '<b>💾 Save duplicate</b>',
              cancelButtonText: '<b>Cancel</b>',
            })
            if (!duplicateConfirmed) return { saved: false, resume: current }
          }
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
          const response = await authFetch(VAULT_RESUMES_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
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
          // Phase 6C (Task 1) — MS Word–STYLE clean state: the new unit now
          // persists EXACTLY this payload → mark the session saved (the
          // /edit_resume blocker never pops a stray "Unsaved Changes" modal
          // for an unedited fresh save).
          markResumeSaved(stableKey({ data: resumeData, template: template || 'classic' }))
          // Immediate context sync — GET /api/vault refreshes AuthContext's
          // vault (buckets included) so Resume Storage renders the fresh count.
          await refreshVault?.()
          toast.success(`Saved ${resume.title}`)
          return { saved: true, resume }
        }

        // SAVE with an open file → atomic in-place overwrite (PUT) of the SAME
        // resumeId — payload + updatedAt refresh, no duplicate clone, title
        // preserved (renames ride the badge's inline rename / PATCH).
        const response = await authFetch(VAULT_RESUME_ENDPOINT(targetId), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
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
        // Phase 6C (Task 1) — MS Word–STYLE clean state: the in-place PUT
        // overwrote the open unit with EXACTLY this payload → the session is
        // saved (isSaved = true); no name prompt ever fires for an existing
        // file, and the route-change guard stays silent until a real edit.
        markResumeSaved(stableKey({ data: resumeData, template: template || 'classic' }))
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