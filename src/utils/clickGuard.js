// FINAL v2.1 — lightweight spam-click guard (shared across /quick_craft,
// /create_resume, /vault and /karman_o-meter).
//
// Every protected action routes its clicks through allowClick(key): clicks on
// the SAME key are logged into a rolling 1.5s window; once the 4th click
// lands inside the window the guard BLOCKS the execution and fires a single
// throttled warning toast — "Yo, calm down! Too many clicks!" (one toast per
// 2.5s, so warnings never stack).
//
// Locked / in-flight buttons MUST call allowClick BEFORE their own busy
// guards (and use aria-disabled instead of the HTML `disabled` attribute) so
// repeated clicks on a locked button are still counted and caught.
//
// Usage: onClick={() => { if (!allowClick('qc-save')) return; handleSave() }}
import { toast } from 'react-toastify'

const ROLLING_WINDOW_MS = 1500
const MAX_CLICKS_IN_WINDOW = 4
const TOAST_COOLDOWN_MS = 2500

let lastWarnAt = 0
const clickLog = new Map()

const warnThrottled = () => {
  const now = Date.now()
  if (now - lastWarnAt >= TOAST_COOLDOWN_MS) {
    lastWarnAt = now
    toast.warn('Yo, calm down! Too many clicks!')
  }
}

// Returns true when the click MAY execute; false (with the single throttled
// warning toast) once the same key has been clicked >= 4 times in 1.5s.
export const allowClick = (key) => {
  const now = Date.now()
  const recent = (clickLog.get(key) || []).filter((ts) => now - ts < ROLLING_WINDOW_MS)
  recent.push(now)
  clickLog.set(key, recent)
  if (recent.length >= MAX_CLICKS_IN_WINDOW) {
    warnThrottled()
    return false
  }
  return true
}

export default allowClick