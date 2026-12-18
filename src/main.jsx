import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { GoogleOAuthProvider } from '@react-oauth/google'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './components/Auth/AuthProvider.jsx'
import { GOOGLE_CLIENT_ID } from './config'

// Subphase 2B — Google OAuth provider + auth session context. The provider is
// mounted only when VITE_GOOGLE_CLIENT_ID is configured (the navbar control
// falls back to an informative toast button otherwise); AuthProvider always
// runs so /vault can render its sign-in prompt for guests.
const appTree = (
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>
)

createRoot(document.getElementById('root')).render(
  GOOGLE_CLIENT_ID ? (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      {appTree}
    </GoogleOAuthProvider>
  ) : (
    appTree
  ),
)
