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
const RESUME_TEMPLATES = [
  { id: 'classic', label: 'Classic Serif', hint: 'Centered Garamond serif · bold black rules · education-first', dot: 'bg-slate-900 ring-1 ring-white/40' },
  { id: 'modern', label: 'Modern Teal', hint: 'Inter sans · teal accent bar · experience-first', dot: 'bg-teal-500' },
  { id: 'minimal', label: 'Executive Minimal', hint: 'Editorial serif name + Inter body · airy 1px rules', dot: 'bg-slate-400' },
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
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider transition-all duration-200 ease-out ' +
              (active
                ? 'border border-teal-400/50 bg-teal-500/25 text-teal-100 shadow-md shadow-teal-500/20'
                : 'border border-transparent text-white/60 hover:bg-white/10 hover:text-white')
            }
          >
            <span aria-hidden='true' className={'h-1.5 w-1.5 shrink-0 rounded-full ' + tpl.dot} />
            {tpl.label}
          </button>
        )
      })}
    </div>
  )
}

export default TemplateSwitcher