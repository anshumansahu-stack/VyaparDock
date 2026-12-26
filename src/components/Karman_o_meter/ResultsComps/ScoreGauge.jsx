import { useEffect, useRef, useState } from 'react'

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

// Phase 4 (Task 2) — the 3-tier coverage color grading:
//   RED   < 33.3%  (rose-500 — matches the gauge's skill-gap track tint)
//   YELLOW 33.3% – 66.7% (amber-500)
//   GREEN > 66.7%  (emerald-500)
// The same boundaries drive the qualitative tier pill so the arc and the
// pill can never disagree.
const GRADE_RED = '#f43f5e'
const GRADE_AMBER = '#f59e0b'
const GRADE_GREEN = '#10b981'

const gradeFor = (score) => {
  if (score > 66.7) return GRADE_GREEN
  if (score >= 33.3) return GRADE_AMBER
  return GRADE_RED
}

const tierFor = (score) => {
  if (score > 66.7)
    return { label: 'Strong Match', cls: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200' }
  if (score >= 33.3)
    return { label: 'Moderate Match', cls: 'border-amber-400/40 bg-amber-500/15 text-amber-200' }
  return { label: 'Needs Optimization', cls: 'border-rose-400/40 bg-rose-500/15 text-rose-200' }
}

// Phase 6C (Task 3) — the 4-QUADRANT score interpretation matrix. The
// High/Low split rides the SAME 66.7 boundary as the gauge's green grade,
// so the highlighted quadrant can never disagree with the arc/tier pill.
// Each quadrant carries an explicit Impression verdict (High | Medium |
// Low) + the one-line action the user should take.
const QUADRANT_HIGH = 66.7
const QUADRANTS = [
  {
    id: 'hh',
    title: 'High Cosine · High Coverage',
    impression: 'High',
    impressionCls: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
    body: 'Strong overall fit and ATS keyword match — ready to apply.',
  },
  {
    id: 'hl',
    title: 'High Cosine · Low Coverage',
    impression: 'Medium',
    impressionCls: 'border-amber-400/50 bg-amber-500/20 text-amber-200',
    body: 'Right domain/story, but missing exact JD keywords — weave missing skills/terms into existing bullets.',
  },
  {
    id: 'lh',
    title: 'Low Cosine · High Coverage',
    impression: 'Medium',
    impressionCls: 'border-amber-400/50 bg-amber-500/20 text-amber-200',
    body: 'Keywords are present, but overall framing/impact doesn\u2019t align — tailor summary and bullet phrasing toward the role.',
  },
  {
    id: 'll',
    title: 'Low Cosine · Low Coverage',
    impression: 'Low',
    impressionCls: 'border-rose-400/50 bg-rose-500/20 text-rose-200',
    body: 'Significant role mismatch — add JD-aligned projects or pick a closer role track.',
  },
]

const quadrantIdFor = (cosine, coverage) =>
  `${cosine > QUADRANT_HIGH ? 'h' : 'l'}${coverage > QUADRANT_HIGH ? 'h' : 'l'}`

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

  // Phase 4 (Task 2) — the gauge arc rides the 3-tier red/yellow/green grade.
  const strokeColor = gradeFor(activeScore)
  const tier = tierFor(activeScore)
  // Phase 6C (Task 3) — the user's ACTIVE quadrant in the (i) popover matrix.
  const activeQuadrant = quadrantIdFor(cosine, coverage)
  // Phase 4 (Task 3) — the (i) explainer popover state + dismissal wiring.
  const [infoOpen, setInfoOpen] = useState(false)
  const infoWrapRef = useRef(null)
  useEffect(() => {
    if (!infoOpen) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setInfoOpen(false)
    }
    const onMouseDown = (event) => {
      if (infoWrapRef.current && !infoWrapRef.current.contains(event.target)) {
        setInfoOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onMouseDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onMouseDown)
    }
  }, [infoOpen])

  return (
    <div
      className='animate-scale-in flex flex-col items-center gap-4'
      style={{ animationDelay: '100ms' }}
    >
      {/* Segmented metric switch + Phase 4 (Task 3) — the (i) explainer */}
      <div ref={infoWrapRef} className='relative inline-flex items-center gap-2'>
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
        <button
          type='button'
          onClick={() => setInfoOpen((open) => !open)}
          aria-expanded={infoOpen}
          aria-label='What do Cosine Match and JD Coverage mean?'
          title='Cosine Match vs JD Coverage — what do they mean?'
          className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border font-serif text-[13px] font-bold italic transition-all duration-200 ease-out ${
            infoOpen
              ? 'border-indigo-300/60 bg-indigo-500/30 text-white'
              : 'border-white/15 bg-white/5 text-white/55 hover:bg-white/10 hover:text-white'
          }`}
        >
          i
        </button>
        {infoOpen && (
          <div
            role='note'
            className='animate-share-menu absolute right-0 top-full z-30 mt-2 max-h-[280px] w-80 overflow-y-auto no-scrollbar rounded-2xl border border-white/10 bg-[#152331]/95 p-4 text-left shadow-xl backdrop-blur-md'
          >
            <p className='text-[11px] font-semibold uppercase tracking-widest text-white/40'>
              Reading your scores
            </p>
            <div className='mt-2.5 flex flex-col gap-2.5'>
              <p className='text-xs leading-relaxed text-white/70'>
                <span className='font-bold text-indigo-200'>Cosine Score</span> — the overall
                semantic &amp; contextual alignment of your resume narrative with the JD.
              </p>
              <p className='text-xs leading-relaxed text-white/70'>
                <span className='font-bold text-emerald-200'>JD Coverage</span> — the exact ATS
                keyword &amp; skill hit-rate (matched ÷ total JD keywords).
              </p>
            </div>

            {/* Phase 6C (Task 3) — 4-quadrant interpretation matrix with
                explicit Impression verdicts; the user's ACTIVE quadrant
                (computed from the live cosine/coverage pair) is highlighted. */}
            <p className='mt-3.5 text-[11px] font-semibold uppercase tracking-widest text-white/40'>
              Score quadrants
            </p>
            <div className='mt-2 flex flex-col gap-2'>
              {QUADRANTS.map((quadrant) => {
                const active = quadrant.id === activeQuadrant
                return (
                  <div
                    key={quadrant.id}
                    className={`rounded-xl border px-3 py-2 transition-all duration-200 ${
                      active
                        ? 'border-indigo-300/60 bg-indigo-500/15 ring-1 ring-indigo-300/40'
                        : 'border-white/10 bg-white/5'
                    }`}
                  >
                    <div className='flex flex-wrap items-center justify-between gap-1.5'>
                      <span
                        className={`text-[11px] font-bold ${active ? 'text-white' : 'text-white/70'}`}
                      >
                        {active ? '⭐ ' : ''}
                        {quadrant.title}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${quadrant.impressionCls}`}
                      >
                        Impression: {quadrant.impression}
                      </span>
                    </div>
                    <p className='mt-1 text-[11px] leading-snug text-white/60'>{quadrant.body}</p>
                    {active && (
                      <p className='mt-1 text-[10px] font-bold uppercase tracking-wider text-indigo-200'>
                        ← your current quadrant
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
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

      {/* Phase 4 (Task 2) — low-coverage action hint: a minimal, professional
          one-liner under the gauge whenever JD Coverage grades RED (< 33.3%). */}
      {metric === 'coverage' && coverage < 33.3 && (
        <p className='animate-fade-in-up max-w-md text-center text-xs font-medium leading-relaxed text-rose-300'>
          Low alignment — consider refining existing bullets with Garud AI or building and adding
          projects aligned with this JD.
        </p>
      )}
    </div>
  )
}

export default ScoreGauge
