// Subphase 2B — Naukri-style completion ring colour bands (shared by the
// navbar avatar ring, the account dropdown and the /vault editor header):
//   0% – 39%   → red
//   40% – 79%  → amber / yellow
//   80% – 100% → green
// Mirrors the backend `vault_store.completion_band` thresholds exactly.
export const completionColor = (percentage) => {
  const pct = Number.isFinite(Number(percentage)) ? Number(percentage) : 0
  if (pct >= 80) return '#22c55e' // green
  if (pct >= 40) return '#f59e0b' // amber
  return '#ef4444' // red
}

export const completionBand = (percentage) => {
  const pct = Number.isFinite(Number(percentage)) ? Number(percentage) : 0
  if (pct >= 80) return 'green'
  if (pct >= 40) return 'amber'
  return 'red'
}