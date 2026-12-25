// Phase 2 — shared "Garud notification" store (the floating-Garud drawer's
// unread inbox).
//
// Every Garud AI result note that used to fire a blocking yellow toast.warn
// (refine-entry contract warnings like "The refined experiences text has 1
// bullet(s)…", QuickCraft auto-pick minimum/blank-section backfill notes,
// skip/gate notices, fallback flags) is pushed here INSTEAD — the 🦅 FAB's
// pulsing badge lights up while unread items exist, and the drawer lists them
// for clean review/dismiss. The store is framework-light (a module array +
// useSyncExternalStore — the exact garudRequests.js pattern) so every Garud
// trigger surface (/edit_resume builder, /quick_craft, /vault) can push and
// every floating Garud drawer can consume without prop drilling.
//
// Item shape: { id, title, body, tone: 'warn' | 'info' | 'success',
//               createdAt, read }
import { useSyncExternalStore } from 'react'

// Bounded inbox — the oldest items are dropped past this cap (a flooded
// notification list is its own UX bug).
const MAX_NOTIFICATIONS = 20

let notifications = []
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

// Stable snapshot object — rebuilt ONLY on mutation (useSyncExternalStore
// requires reference stability between changes).
let snapshot = { items: notifications, unreadCount: 0 }

const rebuildSnapshot = () => {
  snapshot = {
    items: notifications,
    unreadCount: notifications.filter((item) => !item.read).length,
  }
}

const makeId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `garud-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

// Push ONE unread notification (newest first). `tone` picks the drawer chip
// colour ('warn' amber · 'info' indigo · 'success' emerald).
export const pushGarudNotification = ({ title, body = '', tone = 'warn' }) => {
  const cleanTitle = String(title || '').trim()
  if (!cleanTitle) return
  notifications = [
    {
      id: makeId(),
      title: cleanTitle,
      body: String(body || '').trim(),
      tone,
      createdAt: Date.now(),
      read: false,
    },
    ...notifications,
  ].slice(0, MAX_NOTIFICATIONS)
  rebuildSnapshot()
  emit()
}

// Push every string of a backend `warnings` array as ONE batch (a single
// combined unread item keeps the inbox quiet for multi-warning responses).
export const pushGarudWarnings = (warnings, title = 'Garud review notes') => {
  const list = Array.isArray(warnings)
    ? warnings.filter((warning) => typeof warning === 'string' && warning.trim())
    : []
  if (list.length === 0) return
  pushGarudNotification({
    title: list.length === 1 ? title : `${title} (${list.length})`,
    body: list.join('\n'),
    tone: 'warn',
  })
}

// Mark EVERY notification read (the drawer open action — the FAB badge
// silences; the items themselves stay listed until dismissed).
export const markGarudNotificationsRead = () => {
  if (!notifications.some((item) => !item.read)) return
  notifications = notifications.map((item) => (item.read ? item : { ...item, read: true }))
  rebuildSnapshot()
  emit()
}

// Dismiss exactly one notification.
export const dismissGarudNotification = (id) => {
  const next = notifications.filter((item) => item.id !== id)
  if (next.length === notifications.length) return
  notifications = next
  rebuildSnapshot()
  emit()
}

// Clear the whole inbox.
export const clearGarudNotifications = () => {
  if (notifications.length === 0) return
  notifications = []
  rebuildSnapshot()
  emit()
}

const getSnapshot = () => snapshot

// { items, unreadCount } — the full inbox + the FAB badge count.
export const useGarudNotifications = () =>
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot)

// Convenience: the unread count alone (badge-only consumers).
export const useUnreadGarudNotifications = () => useGarudNotifications().unreadCount