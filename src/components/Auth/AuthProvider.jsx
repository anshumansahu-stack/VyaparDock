import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'react-toastify'
import {
  AUTH_GOOGLE_ENDPOINT,
  AUTH_LOGOUT_ENDPOINT,
  AUTH_ME_ENDPOINT,
  VAULT_ENDPOINT,
} from '../../config'
import { AuthContext } from './AuthContext'

// Subphase 2B — auth session provider. Owns { user, vault, completion } and
// the four context actions. Every request rides the HTTP-only session cookie
// (credentials: 'include'); the backend is same-site in dev (localhost ports
// never affect SameSite), so the lax cookie flows without any extra config.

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
        const response = await fetch(AUTH_ME_ENDPOINT, { credentials: 'include' })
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
        const response = await fetch(AUTH_GOOGLE_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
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

  const logout = useCallback(async () => {
    try {
      await fetch(AUTH_LOGOUT_ENDPOINT, { method: 'POST', credentials: 'include' })
    } catch {
      // Best effort — the local session is cleared regardless.
    }
    clearSession()
    toast.info('Logged out')
  }, [clearSession])

  const refreshVault = useCallback(async () => {
    try {
      const response = await fetch(VAULT_ENDPOINT, { credentials: 'include' })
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
    const response = await fetch(VAULT_ENDPOINT, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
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