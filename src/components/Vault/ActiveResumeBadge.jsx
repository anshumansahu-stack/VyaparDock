// Purification — the active saved-resume "file" header/badge: the active
// filename (title) + the atomic resumeId session indicator (short chip; the
// full UUID rides the hover title) + INLINE RENAME (✎ → input → PATCH
// /api/vault/resumes/{resumeId}). Renders NOTHING when no saved resume is
// open (no active session) — the QuickCraft toolbar and the /create_resume
// builder shell both mount it, so an open file is always visible wherever
// the user is working. The session lives in ./activeResumeStore.js and
// survives the /quick_craft <-> /create_resume handoffs, so saving from
// either workspace updates the SAME atomic file unit.
import { useState } from 'react'
import { toast } from 'react-toastify'
import { useAuth } from '../Auth/AuthContext'
import { VAULT_RESUME_ENDPOINT } from '../../config'
// SESSION-TOKEN — credentials 'include' + Authorization: Bearer fallback.
import { authFetch } from '../../utils/authToken'
import { renameActiveResume, useActiveResume } from './activeResumeStore'

const ActiveResumeBadge = ({ className = '' }) => {
  const active = useActiveResume()
  const { refreshVault } = useAuth()
  const [editing, setEditing] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')
  const [renaming, setRenaming] = useState(false)

  if (!active?.resumeId) return null

  const startRename = () => {
    setDraftTitle(active.title || '')
    setEditing(true)
  }
  const cancelRename = () => {
    setEditing(false)
    setRenaming(false)
  }
  const submitRename = async () => {
    const next = draftTitle.trim()
    if (renaming) return
    if (!next || next === (active.title || '')) {
      cancelRename()
      return
    }
    setRenaming(true)
    try {
      const response = await authFetch(VAULT_RESUME_ENDPOINT(active.resumeId), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: next }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.detail || `Rename failed (HTTP ${response.status})`)
      }
      renameActiveResume(next)
      refreshVault?.()
      toast.success(`Renamed to ${next}`)
      cancelRename()
    } catch (error) {
      toast.error(error?.message || 'Rename failed.')
      cancelRename()
    }
  }

  return (
    <span
      className={
        'inline-flex min-w-0 items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-500/10 px-2.5 py-1 ' +
        className
      }
      title={`Active saved resume · atomic resumeId ${active.resumeId}`}
    >
      <span aria-hidden='true' className='shrink-0 text-[11px]'>
        📄
      </span>
      {editing ? (
        <input
          autoFocus
          value={draftTitle}
          disabled={renaming}
          onChange={(event) => setDraftTitle(event.target.value)}
          onBlur={submitRename}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              submitRename()
            } else if (event.key === 'Escape') {
              event.preventDefault()
              cancelRename()
            }
          }}
          aria-label='Rename the active saved resume'
          className='w-36 rounded border border-sky-300/50 bg-slate-900/70 px-1.5 py-0.5 text-[11px] font-bold text-white outline-none'
        />
      ) : (
        <>
          <span className='max-w-[12rem] truncate text-[11px] font-bold text-sky-100'>
            {active.title || 'Untitled resume'}
          </span>
          <span className='shrink-0 rounded-full border border-sky-400/30 bg-sky-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sky-200/80'>
            #{active.resumeId.slice(0, 8)}
          </span>
          <button
            type='button'
            onClick={startRename}
            aria-label='Rename the active saved resume'
            title='Rename this saved resume'
            className='shrink-0 cursor-pointer rounded-full px-1 text-[11px] text-sky-200/80 transition-colors hover:text-white'
          >
            ✎
          </button>
        </>
      )}
    </span>
  )
}

export default ActiveResumeBadge