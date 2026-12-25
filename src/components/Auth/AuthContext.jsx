import { createContext, useContext } from 'react'

// Subphase 2B — Auth context container (the provider lives in AuthProvider.jsx
// so this module exports NO components — keeps the react-refresh
// only-export-components rule quiet, mirroring the DataContext/ROMContext
// container convention used by Create_Resume and Karman_o_meter).
//
// Shape: { user, vault, completion, maxStorageLimit, authStatus,
//          loginWithGoogle, logout, refreshVault, updateVault }
// Phase 3 — maxStorageLimit is the per-user artifact slot cap (default 10,
// hard ceiling 20) served by GET/PUT /api/vault.
export const AuthContext = createContext(null)

export const useAuth = () => useContext(AuthContext)