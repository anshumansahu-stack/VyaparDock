import React, { useContext } from 'react'
import { DataContext } from '../DataContext'

// ---------------------------------------------------------------------------
// TemplateSwitcher — pill bar for the Phase 2 multi-template resume system.
// Rendered above the live preview (PagePreview.jsx), inside the AI Resume
// Studio right pane, and as the /create_resume/view_form header bar. The
// selection is owned by CreateResume.jsx (persisted to localStorage under
// 'vyapardock_resume_template') and applied to the printable sheet through
// the data-template attribute on .papertoprint (Page.jsx).
// All three templates keep real selectable vector text for ATS/print export.
// ---------------------------------------------------------------------------
export const RESUME_TEMPLATES = [
  { id: 'classic', label: 'Classic', hint: 'EB Garamond serif · traditional rules' },
  { id: 'modern', label: 'Modern', hint: 'Geometric sans · slate & teal accents' },
  { id: 'minimal', label: 'Minimal', hint: 'Editorial serif · airy 1px rules' },
]

const TemplateSwitcher = ({ className = '' }) => {
  const ctx = useContext(DataContext) || {}
  const selectedTemplate = ctx.selectedTemplate || 'classic'
  const setSelectedTemplate = ctx.setSelectedTemplate

  return (
    <div
      className={
        'no-print flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-white/15 bg-slate-900/60 px-2 py-1.5 backdrop-blur-md ' +
        className
      }
      role="group"
      aria-label="Resume template selector"
    >
      <span className="px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">
        Template
      </span>
      {RESUME_TEMPLATES.map((tpl) => {
        const active = selectedTemplate === tpl.id
        return (
          <button
            key={tpl.id}
            type="button"
            title={tpl.hint}
            aria-pressed={active}
            onClick={() => setSelectedTemplate?.(tpl.id)}
            className={
              'rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider transition-all duration-200 ease-out ' +
              (active
                ? 'border border-teal-400/50 bg-teal-500/25 text-teal-100 shadow-md shadow-teal-500/20'
                : 'border border-transparent text-white/60 hover:bg-white/10 hover:text-white')
            }
          >
            {tpl.label}
          </button>
        )
      })}
    </div>
  )
}

export default TemplateSwitcher