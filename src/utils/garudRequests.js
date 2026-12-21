// FINAL v2.1 — shared "Garud AI request in flight" counter (guardrail 1).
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