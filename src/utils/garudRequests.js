// FINAL v2.1 — shared "Garud AI request in flight" counter (guardrail 1).
// Phase 2 — this module also owns the SUBTLE fallback toast contract
// (notifyGarudFallback) shared by every Garud AI trigger surface.
//
// Every Garud AI call site (per-entry ✨ Enhance with Garud / ✨ Enhance
// One-Liner refinements, README ingestion …) brackets its request with
// beginGarudRequest() / endGarudRequest() — the end call ALWAYS runs in a
// finally. Consumers subscribe via useGarudRequestsActive() and disable +
// early-return-guard Save / Finalize / Download-PDF / Save-Vault actions
// while ANY request is in flight. The store is framework-light (a module
// counter + useSyncExternalStore) so it works across the whole component
// tree without prop drilling or context rewiring.
import { useSyncExternalStore } from 'react'
import { toast } from 'react-toastify'
// SESSION-TOKEN — every tracked Garud request rides authFetch: credentials
// 'include' + Authorization: Bearer fallback. The auth-gated /api/vault/*
// endpoints (quickcraft auto-select, project ingest) depend on it; the public
// AI endpoints simply ignore the extra header (backend CORS allows creds).
import { authFetch } from './authToken'

let activeRequests = 0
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

const getSnapshot = () => activeRequests

export const beginGarudRequest = () => {
  activeRequests += 1
  emit()
}

export const endGarudRequest = () => {
  activeRequests = Math.max(0, activeRequests - 1)
  emit()
}

// True while ANY registered Garud AI request is in flight.
export const useGarudRequestsActive = () =>
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot) > 0

// ---------------------------------------------------------------------------
// Purification — ADAPTIVE JD-processing wait state (high-latency networks).
//
// The old hard 35s AbortController cutoff prematurely aborted valid Garud AI
// processing on shared/hostel networks (the backend now auto-retries with
// progressive 20s -> 35s -> 45s timeouts — up to ~105s of legitimate work).
// startJdProcessingRequest replaces it: the request runs WITHOUT a hard cutoff
// by default while an `onWait` ticker drives a live elapsed-seconds counter in
// the loader UI; after JD_SLOW_NETWORK_AFTER_MS (20s) the UI flips to the
// "Slow network detected" state and reveals Keep Waiting / Cancel controls.
//   • Keep Waiting → removes the generous safety backstop entirely — the
//     request may run until it completes or the user cancels.
//   • Cancel → user-initiated abort (JdProcessingCancelledError).
//   • No interaction → a 150s safety backstop aborts a genuinely dead request
//     (JdProcessingTimeoutError) so the UI can never hang forever.
// ---------------------------------------------------------------------------

export const JD_SLOW_NETWORK_AFTER_MS = 20000
export const JD_PROCESSING_SAFETY_TIMEOUT_MS = 150000

// Typed errors so call sites can distinguish a provider stall / user cancel
// from a genuine upstream failure (and surface the right guidance).
export class JdProcessingTimeoutError extends Error {
  constructor() {
    super(
      'The AI provider took too long to respond — your JD is safe. Please retry the analysis.'
    )
    this.name = 'JdProcessingTimeoutError'
    this.isJdTimeout = true
  }
}

export class JdProcessingCancelledError extends Error {
  constructor() {
    super('Request cancelled.')
    this.name = 'JdProcessingCancelledError'
    this.isJdCancelled = true
  }
}

// Starts a JD-processing fetch with the adaptive wait contract. Returns
// { promise, cancel, keepWaiting }: `promise` rejects with the typed errors
// above; `cancel()` aborts user-side; `keepWaiting()` dismisses the slow-
// network warning AND the safety backstop. The 1s ticker is ALWAYS cleared
// (finally). `onWait({ elapsed, slow, keepWaiting })` fires every second.
export const startJdProcessingRequest = (url, options = {}, { onWait } = {}) => {
  const controller = new AbortController()
  const startedAt = Date.now()
  let keepWaiting = false
  let cancelled = false
  let safetyAborted = false
  const notify = () => {
    if (!onWait) return
    const elapsed = Math.max(0, Math.floor((Date.now() - startedAt) / 1000))
    onWait({
      elapsed,
      slow: !keepWaiting && Date.now() - startedAt >= JD_SLOW_NETWORK_AFTER_MS,
      keepWaiting,
    })
  }
  const ticker = setInterval(() => {
    const elapsedMs = Date.now() - startedAt
    notify()
    if (!keepWaiting && !cancelled && elapsedMs >= JD_PROCESSING_SAFETY_TIMEOUT_MS) {
      safetyAborted = true
      controller.abort()
    }
  }, 1000)
  const promise = authFetch(url, { ...options, signal: controller.signal })
    .catch((error) => {
      if (cancelled) throw new JdProcessingCancelledError()
      if (safetyAborted || error?.name === 'AbortError') throw new JdProcessingTimeoutError()
      throw error
    })
    .finally(() => clearInterval(ticker))
  return {
    promise,
    cancel: () => {
      cancelled = true
      controller.abort()
    },
    keepWaiting: () => {
      keepWaiting = true
      notify()
    },
  }
}

// ---------------------------------------------------------------------------
// Purification — gateway-error sanitization (zero dead-end task).
//
// Upstream AI gateways (and the proxies in front of them) sometimes answer
// with raw HTML error pages ("502 Bad Gateway", nginx/cloudflare boilerplate)
// instead of the backend's clean JSON {detail}. Those strings must NEVER leak
// into user-facing toasts / SweetAlerts / error banners. sanitizeUpstreamDetail
// keeps a clean backend detail (the friendly "AI gateway temporarily
// overloaded on this network." 503 included), replaces anything HTML-ish or
// gateway-boilerplate with a calm fallback message, and caps the length so
// the cascade attempt-history strings stay readable.
// ---------------------------------------------------------------------------
const GATEWAY_HTML_RE =
  /<\/?(?:html|body|head|div|span|p|br|title|h[1-6]|table|script|style|center|noscript)\b/i
const GATEWAY_BOILERPLATE_RE =
  /(?:bad gateway|gateway time-?out|service (?:unavailable|temporarily unavailable)|cloudflare|nginx|error code \d{3}|<!doctype)/i
const SANITIZED_DETAIL_MAX_CHARS = 600

export const sanitizeUpstreamDetail = (
  detail,
  fallback = 'The AI gateway was slow or overloaded — please retry in a few seconds.'
) => {
  const text = typeof detail === 'string' ? detail.trim() : ''
  if (!text) return fallback
  if (GATEWAY_HTML_RE.test(text) || GATEWAY_BOILERPLATE_RE.test(text)) return fallback
  return text.length > SANITIZED_DETAIL_MAX_CHARS
    ? `${text.slice(0, SANITIZED_DETAIL_MAX_CHARS - 3).trimEnd()}...`
    : text
}

// ---------------------------------------------------------------------------
// Phase 6 (Task 5) — UNIFIED FLOATING-BUTTON TELEMETRY + CONCURRENT-CALL
// GUARD + STOP (■).
//
// Every Garud AI trigger on /edit_resume, /quick_craft and /vault now rides
// startGarudTrackedRequest(): the request registers itself in this GLOBAL
// telemetry store, and the ONLY status surface is the unified floating Garud
// button (FloatingGarudDock on /quick_craft + /vault, AICopilotBar's orb on
// /edit_resume) — spinning progress ring, live elapsed-seconds counter,
// slow-network retry label and the ■ Stop button. The inline per-field
// overlays ("Garud is refining this entry… (5s)") are GONE.
//
//   • Concurrent guard — a second trigger while ANY Garud request is in
//     flight is blocked immediately with the yellow warning toast
//     "Garud is already working overtime!" (startGarudTrackedRequest
//     returns null; the caller aborts cleanly).
//   • Stop (■) — stopActiveGarudRequest() aborts the active AbortController
//     instantly, the tracked promise rejects with JdProcessingCancelledError
//     (the caller's finally resets its busy state), the global store clears
//     and ONE subtle "Garud analysis stopped" toast fires. Callers use
//     consumeGarudStopToast() to suppress their own cancel toast so only
//     the store's message is shown.
// ---------------------------------------------------------------------------

export const GARUD_OVERTIME_TOAST = 'Garud is already working overtime!'
export const GARUD_STOPPED_TOAST = 'Garud analysis stopped'

let activeGarud = null // { cancel, keepWaiting, label } | null
let telemetrySnapshot = null // { label, elapsed, slow, keepWaiting } | null
let stopToastShown = false
const telemetryListeners = new Set()

const emitTelemetry = () => {
  telemetryListeners.forEach((listener) => listener())
}

const subscribeTelemetry = (listener) => {
  telemetryListeners.add(listener)
  return () => telemetryListeners.delete(listener)
}

const getTelemetrySnapshot = () => telemetrySnapshot

/** True while ANY tracked Garud request is in flight (module-level check). */
export const isGarudBusy = () => activeGarud !== null

/** Reactive in-flight telemetry for the floating Garud buttons (null = idle). */
export const useGarudTelemetry = () =>
  useSyncExternalStore(subscribeTelemetry, getTelemetrySnapshot, getTelemetrySnapshot)

/**
 * Start a Garud AI request with GLOBAL telemetry + the concurrent-call guard.
 * Returns { promise, keepWaiting } — or null when another Garud request is
 * already in flight (the yellow "Garud is already working overtime!" warning
 * has already fired; the caller must abort its own local busy state).
 * The shared counter (begin/endGarudRequest) brackets the request so the
 * Save/Finalize/PDF guardrails keep working app-wide, and the promise
 * AUTO-CLEARS the store (ring/counter/Stop) in a finally.
 */
export const startGarudTrackedRequest = (url, options = {}, label = 'Garud is working…') => {
  if (activeGarud) {
    toast.warn(GARUD_OVERTIME_TOAST, { toastId: 'garud-overtime', autoClose: 2500 })
    return null
  }
  const { promise, cancel, keepWaiting } = startJdProcessingRequest(url, options, {
    onWait: (waitState) => {
      telemetrySnapshot = { label, ...waitState }
      emitTelemetry()
    },
  })
  activeGarud = { cancel, keepWaiting, label }
  beginGarudRequest()
  telemetrySnapshot = { label, elapsed: 0, slow: false, keepWaiting: false }
  emitTelemetry()
  const finished = promise.finally(() => {
    activeGarud = null
    telemetrySnapshot = null
    emitTelemetry()
    endGarudRequest()
  })
  return { promise: finished, keepWaiting }
}

/** Dismiss the slow-network warning + the 150s safety backstop (dock pill). */
export const keepWaitingGarudRequest = () => {
  if (!activeGarud) return
  activeGarud.keepWaiting?.()
}

/**
 * Abort the active Garud request from the floating button's Stop (■): the
 * AbortController fires immediately, the store resets cleanly and ONE subtle
 * "Garud analysis stopped" toast fires. Returns false when nothing is in
 * flight.
 */
export const stopActiveGarudRequest = () => {
  if (!activeGarud) return false
  stopToastShown = true
  activeGarud.cancel()
  toast.info(GARUD_STOPPED_TOAST, { toastId: 'garud-stopped', autoClose: 2500 })
  return true
}

/**
 * Call-site catch helper: TRUE when the current rejection came from a
 * floating-button Stop (the store already toasted "Garud analysis stopped" —
 * the call site must NOT add its own "cancelled" toast). Consumed once.
 */
export const consumeGarudStopToast = () => {
  const shown = stopToastShown
  stopToastShown = false
  return shown
}

// ---------------------------------------------------------------------------
// Phase 2 — the SUBTLE fallback-status toast (shared by EVERY Garud AI
// trigger: Enhance CV, Enhance One-Liner, the Vault enhance buttons, project
// ingestion and QuickCraft auto-pick). Every generative endpoint answers
// 200 OK + `fallbackUsed: true` + `fallbackReason` when the backend's full
// provider cascade was exhausted and the deterministic local synthesis took
// over — this fires ONE calm info toast (never an error, never a blocking
// yellow warning) so the user knows the result came from fast local mode.
// ---------------------------------------------------------------------------
export const GARUD_FALLBACK_TOAST =
  '🦅 Garud gateway was busy — this result came from fast local mode'

export const notifyGarudFallback = (data) => {
  if (data && data.fallbackUsed === true) {
    toast.info(GARUD_FALLBACK_TOAST, { toastId: 'garud-fallback' })
  }
}