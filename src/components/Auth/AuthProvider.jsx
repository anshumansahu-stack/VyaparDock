import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'react-toastify'
import {
  AUTH_GOOGLE_ENDPOINT,
  AUTH_LOGOUT_ENDPOINT,
  AUTH_ME_ENDPOINT,
  VAULT_ENDPOINT,
} from '../../config'
import { AuthContext } from './AuthContext'
// SESSION-TOKEN — authFetch always sends credentials: 'include' (the cookie
// path) AND attaches Authorization: Bearer whenever a #token= fragment JWT is
// stored in sessionStorage (the strict-third-party-cookie-blocker path).
import { authFetch, clearStoredSessionToken } from '../../utils/authToken'

// Subphase 2B — auth session provider. Owns { user, vault, completion } and
// the four context actions. Every request rides the HTTP-only session cookie
// (credentials: 'include'); the backend is same-site in dev (localhost ports
// never affect SameSite), so the lax cookie flows without any extra config.

// REDIRECT-FIX — Google Sign-In runs ux_mode='redirect' (see
// AuthNavbarControls.jsx): clicking the button navigates the CURRENT TAB to
// Google's OAuth screen instead of calling window.open(), so popup blockers
// and privacy extensions can never intercept it. login_uri now points at the
// backend (/api/auth/google/redirect), which consumes the form_post credential
// and 303-redirects the browser to {FRONTEND_URL}/vault with a clean URL — so
// this fragment reader is a DEFENSIVE FALLBACK for any delivery variant that
// still lands the signed-JWT id_token on the SPA (#credential=<jwt> fragment,
// query-string or legacy id_token alias). It scrubs the consumed params from
// the address bar via history.replaceState so the JWT never lingers in the
// URL, browser history, or referrer headers.
const readGoogleRedirectCredential = () => {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const query = new URLSearchParams(window.location.search)
  const credential =
    hash.get('credential') ||
    hash.get('id_token') ||
    query.get('credential') ||
    query.get('id_token') ||
    null
  const scrubUrl = () => {
    const params = new URLSearchParams(window.location.search)
    params.delete('credential')
    params.delete('id_token')
    const qs = params.toString()
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${qs ? `?${qs}` : ''}`,
    )
  }
  return { credential, scrubUrl }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [vault, setVault] = useState(null)
  const [completion, setCompletion] = useState(0)
  // Phase 3 — the user's PER-BUCKET artifact storage cap (savedResumes /
  // savedJDs / savedCoverLetters / savedJobs): default 10, hard ceiling 20
  // (premium tiers). Served by GET/PUT /api/vault; drives the storage
  // capacity bars + the "New Save in Vault" full-storage pre-check.
  const [maxStorageLimit, setMaxStorageLimit] = useState(10)
  // loading → silent /api/auth/me restore in flight; then authenticated/guest.
  const [authStatus, setAuthStatus] = useState('loading')

  const readLimit = (data) =>
    typeof data?.maxStorageLimit === 'number' && data.maxStorageLimit >= 1
      ? data.maxStorageLimit
      : 10

  const applySession = useCallback((data) => {
    setUser(data?.user ?? null)
    setVault(data?.vault ?? null)
    setCompletion(typeof data?.completion === 'number' ? data.completion : 0)
    setMaxStorageLimit(readLimit(data))
    setAuthStatus(data?.user ? 'authenticated' : 'guest')
  }, [])

  const clearSession = useCallback(() => {
    setUser(null)
    setVault(null)
    setCompletion(0)
    setMaxStorageLimit(10)
    setAuthStatus('guest')
  }, [])

  // Silent session restore on mount — a 401 or an offline backend simply means
  // guest (never a toast; the navbar renders the sign-in button instead).
  useEffect(() => {
    let cancelled = false
    const restore = async () => {
      try {
        const response = await authFetch(AUTH_ME_ENDPOINT)
        if (!response.ok) {
          if (!cancelled) clearSession()
          return
        }
        const data = await response.json()
        if (!cancelled) applySession(data)
      } catch {
        if (!cancelled) clearSession()
      }
    }
    restore()
    return () => {
      cancelled = true
    }
  }, [applySession, clearSession])

  const loginWithGoogle = useCallback(
    async (credential) => {
      try {
        const response = await authFetch(AUTH_GOOGLE_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ credential }),
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok) {
          // Backend rejections (invalid token 401, unconfigured 503, Mongo 503)
          // carry a human-readable `detail` — surface it verbatim.
          throw new Error(data?.detail || `Google sign-in failed (HTTP ${response.status})`)
        }
        applySession(data)
        // Purification — welcome toast: greet by FIRST name, extracted
        // cleanly from the session user (user.name → given_name fallback);
        // a nameless profile degrades to the safe "Welcome!" toast.
        const sessionUser = data?.user || {}
        const firstName =
          String(sessionUser.name || '').trim().split(/\s+/)[0] ||
          String(sessionUser.given_name || '').trim()
        toast.success(firstName ? `Welcome, ${firstName}!` : 'Welcome!')
        return data
      } catch (error) {
        if (error instanceof TypeError) {
          // fetch-level network failure: backend down, or the CORS preflight /
          // credentialed request was blocked by the browser.
          const message =
            'Cannot reach the backend — make sure the FastAPI server is running on http://localhost:8000 and allows http://localhost:5173 (CORS + credentials).'
          toast.error(message)
          console.error('[Auth] Network error posting to', AUTH_GOOGLE_ENDPOINT, error)
          return null
        }
        toast.error(error?.message || 'Google sign-in failed')
        console.error('[Auth] Google sign-in failed:', error)
        return null
      }
    },
    [applySession],
  )

  // REDIRECT-FIX — consume the Google redirect callback on mount: when
  // <GoogleLogin ux_mode='redirect'> returns, the ID token rides in the URL
  // fragment (#credential=<jwt>). Read it once, scrub it from the address bar
  // SYNCHRONOUSLY (so StrictMode's double-mount can never double-post and a
  // refresh never replays a consumed token), then forward it through the exact
  // same POST /api/auth/google path the popup flow used — the welcome toast
  // and session apply are already handled inside loginWithGoogle.
  useEffect(() => {
    const { credential, scrubUrl } = readGoogleRedirectCredential()
    if (!credential) return undefined
    scrubUrl()
    // Wrapped in an async function (same pattern as the silent `restore`
    // effect above) so no setState ever runs synchronously inside the effect
    // body — keeps react-hooks/set-state-in-effect quiet.
    const consumeRedirect = async () => {
      await loginWithGoogle(credential)
    }
    consumeRedirect()
    return undefined
  }, [loginWithGoogle])

  const logout = useCallback(async () => {
    try {
      await authFetch(AUTH_LOGOUT_ENDPOINT, { method: 'POST' })
    } catch {
      // Best effort — the local session is cleared regardless.
    }
    // SESSION-TOKEN — the Bearer fallback dies with the logout (the endpoint
    // above already cleared the HTTP-only cookie).
    clearStoredSessionToken()
    clearSession()
    toast.info('Logged out')
  }, [clearSession])

  const refreshVault = useCallback(async () => {
    try {
      const response = await authFetch(VAULT_ENDPOINT)
      if (!response.ok) return null
      const data = await response.json()
      setVault(data?.vault ?? null)
      setCompletion(typeof data?.completion === 'number' ? data.completion : 0)
      setMaxStorageLimit(readLimit(data))
      return data
    } catch {
      return null
    }
  }, [])

  const updateVault = useCallback(async (nextVault) => {
    const response = await authFetch(VAULT_ENDPOINT, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nextVault),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data?.detail || 'Vault save failed')
    setVault(data?.vault ?? null)
    setCompletion(typeof data?.completion === 'number' ? data.completion : 0)
    setMaxStorageLimit(readLimit(data))
    return data
  }, [])

  const value = useMemo(
    () => ({
      user,
      vault,
      completion,
      maxStorageLimit,
      authStatus,
      loginWithGoogle,
      logout,
      refreshVault,
      updateVault,
    }),
    [
      user,
      vault,
      completion,
      maxStorageLimit,
      authStatus,
      loginWithGoogle,
      logout,
      refreshVault,
      updateVault,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}