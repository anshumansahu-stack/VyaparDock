import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { GoogleLogin } from '@react-oauth/google'
import { toast } from 'react-toastify'
import { GOOGLE_CLIENT_ID } from '../../config'
import { useAuth } from './AuthContext'
import CompletionRing from './CompletionRing'
import { completionColor } from './completionColor'

// Subphase 2B — navbar auth controls (replaces the old dead Login / Sign Up
// placeholder links):
//  • logged out → "Sign in with Google" (@react-oauth/google identity button;
//    an informative toast button when VITE_GOOGLE_CLIENT_ID is not configured).
//  • logged in  → Google avatar inside the Naukri-style completion ring +
//    account dropdown (completion %, "My Master Vault" → /vault, "Logout").
// Dropdown behaviour mirrors CreateResumeDropdown: hover opens on desktop
// (pointerType 'mouse' guard so touch taps never double-fire), click/tap
// toggles, outside click/tap closes, and every route change closes via the
// render-phase reset pattern (no effect-body setState).

const triggerClasses =
  'font-[Braah_One] text-[2.3vh] text-indigo-100 py-1 px-2 rounded-t-xl hover:scale-105 origin-bottom transition-all hover:bg-indigo-100/20 text-center whitespace-nowrap'

// Configured variant — lives in its own component so the Google component
// only ever runs underneath a mounted GoogleOAuthProvider (main.jsx mounts the
// provider only when GOOGLE_CLIENT_ID exists).
//
// TOKEN-FIX: useGoogleLogin's implicit flow (GIS oauth2.initTokenClient →
// requestAccessToken) delivers an { access_token } — it NEVER returns the
// { credential } (signed JWT id_token) that POST /api/auth/google verifies via
// google.oauth2.id_token.verify_oauth2_token. The <GoogleLogin /> component
// uses accounts.id.initialize + renderButton instead, whose callback natively
// returns { credential, clientId, select_by } — exactly the id_token the
// backend expects, forwarded untouched to AuthProvider.loginWithGoogle.
// theme='filled_black' + pill shape keep the Google-rendered iframe button
// clean on the dark navbar; every failure path still surfaces as a visible
// toast + console error.
const GoogleSignInButton = ({ onCredential }) => (
  <GoogleLogin
    onSuccess={(credentialResponse) => {
      const credential = credentialResponse?.credential
      if (!credential) {
        toast.error(
          'Google sign-in returned no ID token — verify VITE_GOOGLE_CLIENT_ID is a Web application client ID authorized for http://localhost:5173.',
        )
        console.error(
          '[Auth] GoogleLogin credential response missing `credential`:',
          credentialResponse,
        )
        return
      }
      onCredential(credential)
    }}
    onError={() => {
      toast.error(
        'Google sign-in failed — check the browser console (invalid client ID, unauthorized origin, or blocked popup).',
      )
      console.error(
        '[Auth] <GoogleLogin> onError — verify GOOGLE_CLIENT_ID and Authorized JavaScript origins (http://localhost:5173) in Google Cloud Console.',
      )
    }}
    theme='filled_black'
    size='large'
    text='signin_with'
    shape='pill'
  />
)

const UnconfiguredSignInButton = () => (
  <button
    type='button'
    className={triggerClasses}
    onClick={() =>
      toast.error(
        'Google sign-in is not configured — set VITE_GOOGLE_CLIENT_ID in VyaparDock/.env.',
      )
    }
  >
    Sign in with Google
  </button>
)

const AuthNavbarControls = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, completion, authStatus, loginWithGoogle, logout } = useAuth()
  const containerRef = useRef(null)
  const [open, setOpen] = useState(false)

  // Close on every route change — render-phase reset (same pattern as
  // CreateResumeDropdown; avoids react-hooks/set-state-in-effect).
  const [prevPathname, setPrevPathname] = useState(location.pathname)
  if (prevPathname !== location.pathname) {
    setPrevPathname(location.pathname)
    setOpen(false)
  }

  // Close on outside click / tap while open.
  useEffect(() => {
    if (!open) return undefined
    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('touchstart', handlePointerDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('touchstart', handlePointerDown)
    }
  }, [open])

  if (authStatus === 'loading') {
    return (
      <span
        className='inline-block h-8 w-28 animate-pulse rounded-full bg-white/10'
        aria-hidden='true'
      />
    )
  }

  if (!user) {
    return GOOGLE_CLIENT_ID ? (
      <GoogleSignInButton onCredential={loginWithGoogle} />
    ) : (
      <UnconfiguredSignInButton />
    )
  }

  const handleLogout = async () => {
    setOpen(false)
    await logout()
    navigate('/')
  }

  return (
    <div ref={containerRef} className='relative flex items-center'>
      <button
        type='button'
        aria-haspopup='true'
        aria-expanded={open}
        aria-label='Account menu'
        onClick={() => setOpen((prev) => !prev)}
        className='flex items-center rounded-full transition-transform duration-200 hover:scale-105 origin-bottom cursor-pointer'
      >
        <CompletionRing
          completion={completion}
          avatarUrl={user.avatar_url}
          alt={user.name || 'Profile avatar'}
        />
      </button>

      {open && (
        <div className='animate-scale-in absolute right-0 top-full z-50 mt-1 w-64 origin-top-right rounded-2xl border border-white/10 bg-slate-900/95 p-2 shadow-2xl shadow-black/60 backdrop-blur-md'>
          <div className='border-b border-white/10 px-3 pb-2 pt-1.5'>
            <p className='truncate font-[Braah_One] text-sm text-white'>
              {user.name || user.email || 'Signed in'}
            </p>
            {user.email && (
              <p className='truncate text-[11px] text-white/45'>{user.email}</p>
            )}
            <p
              className='mt-1 text-[11px] font-bold'
              style={{ color: completionColor(completion) }}
            >
              Vault completion: {completion}%
            </p>
          </div>
          <button
            type='button'
            onClick={() => {
              setOpen(false)
              navigate('/vault')
            }}
            className='mt-1 flex w-full flex-col gap-0.5 rounded-xl px-3 py-2.5 text-left text-white/85 transition-all duration-200 ease-out hover:bg-white/10 hover:text-white cursor-pointer'
          >
            <span className='font-[Braah_One] text-sm'>🗄️ My Master Vault</span>
            <span className='text-[11px] leading-snug text-white/45'>
              Edit your master profile, sections & skills
            </span>
          </button>
          <button
            type='button'
            onClick={handleLogout}
            className='flex w-full items-center rounded-xl px-3 py-2.5 text-left text-rose-200/90 transition-all duration-200 ease-out hover:bg-rose-500/15 hover:text-rose-100 cursor-pointer'
          >
            <span className='font-[Braah_One] text-sm'>↪ Logout</span>
          </button>
        </div>
      )}
    </div>
  )
}

export default AuthNavbarControls