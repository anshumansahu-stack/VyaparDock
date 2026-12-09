import React, { useEffect, useRef, useState } from 'react'
import { copyTextToClipboard } from './clipboard'

// Share panel rendered in normal document flow under the "Share Output" button.
const ShareMenu = ({ open, title, text }) => {
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  if (!open) return null

  const encodedText = encodeURIComponent(text)
  const encodedTitle = encodeURIComponent(title)

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(text)
    if (ok) {
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleNativeShare = () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({ title, text }).catch(() => {})
    }
  }

  const itemCls =
    'w-full rounded-xl px-3.5 py-2 text-left text-sm font-semibold text-white/80 transition-all duration-200 ease-out hover:bg-white/10 hover:text-white'

  return (
    <div className='animate-share-menu mt-2 flex w-64 flex-col gap-1 rounded-2xl border border-white/10 bg-[#152331]/95 p-2 shadow-xl'>
      <p className='px-2 pt-1 pb-1 text-[11px] font-semibold uppercase tracking-widest text-white/40'>
        Share this report
      </p>
      {typeof navigator !== 'undefined' && navigator.share && (
        <button type='button' onClick={handleNativeShare} className={itemCls}>
          📤 Native Share…
        </button>
      )}
      <a
        href={`https://wa.me/?text=${encodedText}`}
        target='_blank'
        rel='noreferrer'
        className={itemCls}
      >
        🟢 WhatsApp
      </a>
      <a href={`mailto:?subject=${encodedTitle}&body=${encodedText}`} className={itemCls}>
        ✉️ Email
      </a>
      <button type='button' onClick={handleCopy} className={itemCls}>
        {copied ? '✓ Copied!' : '📋 Copy Full Report'}
      </button>
    </div>
  )
}

export default ShareMenu
