import React, { useEffect, useRef, useState } from 'react'

// Semi-circular gauge geometry: viewBox="0 0 200 115", radius 85.
const RADIUS = 85
const CIRCUMFERENCE = Math.PI * RADIUS
const ARC_PATH = 'M 15 100 A 85 85 0 0 1 185 100'

const METRICS = {
  cosine: {
    label: 'Cosine Match',
    caption:
      'Cosine Match compares the weighted skill overlap between your resume and the job description.',
  },
  coverage: {
    label: 'JD Coverage',
    caption:
      'JD Coverage measures how many of the job description skills your resume already includes.',
  },
}

const clampScore = (value) => {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : 0
  if (num < 0) return 0
  if (num > 100) return 100
  return num
}

const formatScore = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

const tierFor = (score) => {
  if (score >= 70)
    return { label: 'Strong Match', cls: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200' }
  if (score >= 40)
    return { label: 'Moderate Match', cls: 'border-amber-400/40 bg-amber-500/15 text-amber-200' }
  return { label: 'Needs Optimization', cls: 'border-rose-400/40 bg-rose-500/15 text-rose-200' }
}

const ScoreGauge = ({ scores }) => {
  const cosine = clampScore(scores?.cosine)
  const coverage = clampScore(scores?.coverage)

  // Cosine Match is the default metric; the toggle switches to JD Coverage.
  const [metric, setMetric] = useState('cosine')
  const activeScore = metric === 'cosine' ? cosine : coverage

  // Smooth count-up of the displayed percentage (0 -> activeScore over 500ms,
  // re-run whenever the metric toggle changes the target score).
  const [displayed, setDisplayed] = useState(0)
  const displayedRef = useRef(0)
  useEffect(() => {
    const from = displayedRef.current
    const to = activeScore
    if (from === to) return undefined
    const duration = 500
    const start = performance.now()
    let raf
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      const value = Math.round((from + (to - from) * eased) * 10) / 10
      displayedRef.current = value
      setDisplayed(value)
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [activeScore])

  const strokeColor = activeScore >= 70 ? '#10b981' : '#f59e0b'
  const tier = tierFor(activeScore)

  return (
    <div
      className='animate-scale-in flex flex-col items-center gap-4'
      style={{ animationDelay: '100ms' }}
    >
      {/* Segmented metric switch */}
      <div className='inline-flex rounded-full border border-white/10 bg-white/5 p-1 transition-all duration-200 ease-out'>
        {Object.keys(METRICS).map((key) => (
          <button
            key={key}
            type='button'
            onClick={() => setMetric(key)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-all duration-200 ease-out ${
              metric === key
                ? 'bg-indigo-500/80 text-white shadow'
                : 'text-white/60 hover:text-white'
            }`}
          >
            {METRICS[key].label}
          </button>
        ))}
      </div>

      {/* Dual-tone semi-circular SVG gauge */}
      <svg viewBox='0 0 200 115' className='h-auto w-full max-w-[280px]' role='img' aria-label={`${METRICS[metric].label} ${formatScore(activeScore)}%`}>
        {/* Background track arc (weak / gap) */}
        <path
          d={ARC_PATH}
          fill='none'
          stroke='rgba(244, 63, 94, 0.25)'
          strokeWidth='14'
          strokeLinecap='round'
        />
        {/* Foreground progress arc (strong match) */}
        <path
          d={ARC_PATH}
          fill='none'
          stroke={strokeColor}
          strokeWidth='14'
          strokeLinecap='round'
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE - (activeScore / 100) * CIRCUMFERENCE}
          style={{
            transition: 'stroke-dashoffset 0.7s cubic-bezier(0.16, 1, 0.3, 1), stroke 0.35s ease',
          }}
        />
        <text
          x='100'
          y='86'
          textAnchor='middle'
          fill='#ffffff'
          fontSize='32'
          fontWeight='800'
          fontFamily='Poppins, sans-serif'
        >
          {formatScore(displayed)}%
        </text>
        <text
          x='100'
          y='106'
          textAnchor='middle'
          fill='rgba(255, 255, 255, 0.55)'
          fontSize='9'
          letterSpacing='2'
        >
          {METRICS[metric].label.toUpperCase()}
        </text>
      </svg>

      {/* Metric caption (re-animates on toggle) */}
      <p
        key={metric}
        className='animate-fade-in-up max-w-sm text-center text-xs text-white/55'
        style={{ animationDelay: '0ms' }}
      >
        {METRICS[metric].caption}
      </p>

      {/* Qualitative tier pill + two-dot legend */}
      <div className='flex flex-wrap items-center justify-center gap-3'>
        <span
          className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all duration-200 ease-out ${tier.cls}`}
        >
          {tier.label}
        </span>
        <span className='flex items-center gap-3 text-xs text-white/60'>
          <span>
            <span className='text-[#10b981]'>●</span> Strong Match
          </span>
          <span>
            <span className='text-rose-400/70'>●</span> Skill Gap
          </span>
        </span>
      </div>
    </div>
  )
}

export default ScoreGauge
