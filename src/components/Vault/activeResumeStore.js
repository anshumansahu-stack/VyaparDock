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
  if (activeResume === null) return
  activeResume = null
  emit()
}

/** Reflect an inline rename (PATCH) in the open session without a refetch. */
export const renameActiveResume = (title) => {
  if (!activeResume) return
  activeResume = { ...activeResume, title: String(title ?? '') }
  emit()
}

/** Reactive access — re-renders the consumer whenever the session changes. */
export const useActiveResume = () =>
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot)