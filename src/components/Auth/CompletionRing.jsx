import { completionColor } from './completionColor'

// Subphase 2B — Naukri-style SVG circular progress ring wrapped around the
// user's Google avatar. The ring stroke colour follows the completion band
// (red < 40 · amber 40–79 · green >= 80 — mirrors the backend
// vault_store.completion_band thresholds) and the dash offset animates
// smoothly whenever the completion percentage changes.

const DEFAULT_SIZE = 44
const STROKE_WIDTH = 3.5

const CompletionRing = ({ completion, avatarUrl, alt, size = DEFAULT_SIZE }) => {
  const pct = Math.max(0, Math.min(100, Number(completion) || 0))
  const radius = (size - STROKE_WIDTH) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - pct / 100)
  const color = completionColor(pct)
  const center = size / 2
  const avatarSize = size - STROKE_WIDTH * 2 - 4

  return (
    <span
      className='relative inline-flex items-center justify-center'
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className='-rotate-90'
        aria-hidden='true'
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill='none'
          stroke='rgba(255,255,255,0.18)'
          strokeWidth={STROKE_WIDTH}
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill='none'
          stroke={color}
          strokeWidth={STROKE_WIDTH}
          strokeLinecap='round'
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{
            transition:
              'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1), stroke 400ms ease',
          }}
        />
      </svg>
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={alt}
          referrerPolicy='no-referrer'
          className='absolute rounded-full object-cover'
          style={{ width: avatarSize, height: avatarSize }}
        />
      ) : (
        <span
          className='absolute font-bold text-white/70'
          style={{ fontSize: size * 0.36 }}
          aria-hidden='true'
        >
          ?
        </span>
      )}
    </span>
  )
}

export default CompletionRing