// Purification — the ACTIVE saved-resume "file" session, shared by
// /quick_craft and /create_resume. When a saved resume is opened (Vault
// "Load into Editor →" / "Load into QuickCraft →") the atomic unit's
// { resumeId, title } becomes the active file; every subsequent Save from
// EITHER workspace updates that exact resumeId in place (PUT), and Save As
// switches the session to the new independent copy. The module singleton
// survives route changes, so the identity rides the /quick_craft <->
// /create_resume handoffs without any payload plumbing (the handoffs only
// carry the draft data — the session store carries the file identity).
// Framework-light store (module state + useSyncExternalStore), the same
// pattern as utils/garudRequests.js.
import { useSyncExternalStore } from 'react'

let activeResume = null
const listeners = new Set()

// Phase 6C (Task 1) — MS Word–STYLE SAVED STATE. The canonical snapshot key
// (useSaveResumeToVault's stableKey over { data, template }) of the payload
// that EXACTLY matches the persisted Vault unit bound to the active session.
// Set on every successful save (PUT in place / POST new unit) and on every
// saved-resume load into a workspace; cleared with the session itself. The
// /edit_resume "Unsaved Changes" blocker consults it: when the live form
// still byte-matches the persisted record there are NO genuine unsaved
// edits, so the stray SweetAlert2 modal never fires on route transitions
// (e.g. /view_resume → /karman_o_meter).
let savedSnapshotKey = ''

const emit = () => {
  listeners.forEach((listener) => listener())
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const getSnapshot = () => activeResume

/** The active { resumeId, title } session (null when no saved file is open). */
export const getActiveResume = () => activeResume

/** Open a saved-resume session (or clear it when `next` lacks a resumeId). */
export const setActiveResume = (next) => {
  activeResume =
    next && next.resumeId
      ? { resumeId: String(next.resumeId), title: String(next.title ?? '') }
      : null
  emit()
}

/** Close the active file session (Start New / Clear Form / unit deleted). */
export const clearActiveResume = () => {
  // Phase 6C (Task 1) — closing the session also retires its saved-state:
  // a blank / new resume is NEVER "saved" until its first successful save.
  savedSnapshotKey = ''
  if (activeResume === null) return
  activeResume = null
  emit()
}

/**
 * Phase 6C (Task 1) — mark the open file CLEAN: record the canonical snapshot
 * key of the payload that now matches the persisted Vault unit (called by
 * useSaveResumeToVault after every successful PUT/POST, and by the builder
 * when a saved unit is loaded). '' = unknown / never saved.
 */
export const markResumeSaved = (snapshotKeyValue) => {
  savedSnapshotKey = String(snapshotKeyValue || '')
  emit()
}

/** The saved-snapshot key the live form is compared against ('' = none). */
export const getResumeSavedSnapshotKey = () => savedSnapshotKey

/** Reflect an inline rename (PATCH) in the open session without a refetch. */
export const renameActiveResume = (title) => {
  if (!activeResume) return
  activeResume = { ...activeResume, title: String(title ?? '') }
  emit()
}

/** Reactive access — re-renders the consumer whenever the session changes. */
export const useActiveResume = () =>
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot)