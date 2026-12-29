// ---------------------------------------------------------------------------
// SESSION-TOKEN — cross-domain production fallback for the HTTP-only session
// cookie. In production the SPA (vyapar-dock.vercel.app) and the API
// (vyapardock-backend.onrender.com) are DIFFERENT sites: browsers with
// strict third-party-cookie blocking (Safari ITP, Brave, Incognito) drop the
// Set-Cookie even with SameSite=None; Secure. The backend therefore also
// accepts `Authorization: Bearer <session JWT>` (auth_session.read_session_
// token) and its /api/auth/google/redirect endpoint appends the JWT to the
// landing URL as `#token=<jwt>` — URL fragments are NEVER sent to servers,
// logged, or leaked via Referer headers. This module:
//   1. captures that fragment ONCE at module import (main.jsx → AuthProvider
//      → this module, i.e. before any React effect or fetch runs) into
//      sessionStorage, then scrubs it from the address bar via
//      history.replaceState so the JWT never lingers in history/copy-paste,
//   2. exposes authFetch — the house fetch wrapper for every /api/auth/* and
//      /api/vault/* call: attaches the Bearer header when a token is stored
//      AND always sends credentials: 'include' so the cookie path works too,
//   3. clearStoredSessionToken() runs on logout so the token dies with the
//      tab session.
// ---------------------------------------------------------------------------

const TOKEN_STORAGE_KEY = 'vyapar_session_token'

const readSessionStore = () => {
  try {
    return window.sessionStorage
  } catch {
    // Private mode / storage disabled — the cookie path still works.
    return null
  }
}

// One-time fragment capture — a deliberate module-import side effect so the
// token is stored BEFORE the first credentialed fetch of any component.
const captureSessionTokenFragment = () => {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const token = hash.get('token')
  if (!token) return
  const store = readSessionStore()
  if (store) {
    try {
      store.setItem(TOKEN_STORAGE_KEY, token)
    } catch {
      // Quota failure — fall back to the cookie-only path.
    }
  }
  // Scrub the fragment from the address bar / history.
  window.history.replaceState(
    null,
    '',
    `${window.location.pathname}${window.location.search}`,
  )
}
captureSessionTokenFragment()

export const getStoredSessionToken = () => {
  const store = readSessionStore()
  if (!store) return ''
  try {
    return store.getItem(TOKEN_STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

export const clearStoredSessionToken = () => {
  const store = readSessionStore()
  if (!store) return
  try {
    store.removeItem(TOKEN_STORAGE_KEY)
  } catch {
    // Nothing to clear — best effort.
  }
}

// The house fetch wrapper for credentialed API calls: ALWAYS
// credentials: 'include' (the cookie path) + Authorization: Bearer whenever
// a session token is stored (the strict-cookie-blocker path). Caller-provided
// headers win — an explicit Authorization is never overwritten.
export const authFetch = (input, init = {}) => {
  const token = getStoredSessionToken()
  const headers = new Headers(init.headers || undefined)
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  return fetch(input, { ...init, headers, credentials: 'include' })
}