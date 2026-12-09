import React from 'react'

// Color grading per category (skills vs. keywords, matched vs. missing).
const VARIANTS = {
  matchedSkill:
    'bg-gradient-to-r from-emerald-500/20 to-teal-500/20 border-emerald-400/40 text-emerald-200',
  matchedKeyword: 'bg-cyan-500/15 border-cyan-400/30 text-cyan-200',
  missingSkill:
    'bg-gradient-to-r from-rose-500/20 to-pink-500/20 border-rose-400/40 text-rose-200',
  missingKeyword: 'bg-amber-500/15 border-amber-400/35 text-amber-200',
}

const ICONS = {
  matchedSkill: '✓',
  matchedKeyword: '✓',
  missingSkill: '+',
  missingKeyword: '+',
}

const SkillPill = ({ label, variant = 'matchedSkill', index = 0 }) => {
  return (
    <span
      className={`animate-pill-pop inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium hover:-translate-y-0.5 hover:brightness-110 hover:shadow-sm transition-all duration-200 ease-out ${VARIANTS[variant] || VARIANTS.matchedSkill}`}
      style={{ animationDelay: `${Math.min(index * 30, 450)}ms` }}
    >
      <span className='font-bold'>{ICONS[variant] || '✓'}</span>
      {label}
    </span>
  )
}

export default SkillPill
