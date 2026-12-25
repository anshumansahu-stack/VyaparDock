// ---------------------------------------------------------------------------
// dateUtils.js — strict ISO date helpers for the HTML5 <input type="date">
// contract (Phase 1).
//
// The builder's DateEntry renders a native <input type="date">, which ONLY
// accepts strict YYYY-MM-DD values — any legacy string ("Sep 2024", "2025-05",
// "2023", "2024/09/12", ...) renders EMPTY and desyncs the input from the
// stored value (and from PagePreview, which formats ISO values nicely). Every
// hydration path (AI drafts, saved resumes, QuickCraft handoffs, vault loads)
// funnels stored dates through `toIsoDateInput` so the form state, the date
// inputs and PagePreview never diverge.
//
// The normalization rules are the byte-identical JS twin of the backend
// step6 `_normalize_date` (also reused by vault_store for the strict ISO
// Projects/POR storage contract):
//   • "YYYY-MM"      → "YYYY-MM-01"
//   • "Mon YYYY"     → "YYYY-MM-01"  (e.g. "Sep 2024" → "2024-09-01")
//   • "YYYY"         → "YYYY-01-01"
//   • "YYYY/MM/DD"   → "YYYY-MM-DD"
//   • present-words  → "Present"
//   • invalid NON-EMPTY → "" (blanked for manual correction — the backend
//     blanks invalid values identically; the vault NEVER fabricates dates)
// ---------------------------------------------------------------------------

// Strict ISO calendar-date pattern (YYYY-MM-DD) — the ONLY shape the native
// date input accepts (besides the literal "Present" for current entries).
export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const MONTH_LOOKUP = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
}

const PRESENT_WORDS = new Set([
  'present', 'current', 'now', 'ongoing', 'till date', 'till now', 'to date',
])

const FULL_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MONTH_DATE_RE = /^\d{4}-\d{2}$/
const MONTH_NAME_RE = /^([A-Za-z]{3,9})[.\s]+(\d{4})$/
const YEAR_SLASH_RE = /^(\d{4})[/-](\d{1,2})(?:[/-](\d{1,2}))?$/
const YEAR_ONLY_RE = /^\d{4}$/

const pad2 = (n) => String(n).padStart(2, '0')

// Normalizes ANY stored date string to the strict input contract:
// "YYYY-MM-DD" | "Present" | "" (invalid/empty).
export const toIsoDateInput = (value) => {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) return ''
  if (PRESENT_WORDS.has(text.toLowerCase())) return 'Present'
  if (FULL_DATE_RE.test(text)) return text
  if (MONTH_DATE_RE.test(text)) return `${text}-01`
  const monthMatch = text.match(MONTH_NAME_RE)
  if (monthMatch) {
    const month = MONTH_LOOKUP[monthMatch[1].slice(0, 3).toLowerCase()]
    if (month) return `${monthMatch[2]}-${pad2(month)}-01`
  }
  const slashMatch = text.match(YEAR_SLASH_RE)
  if (slashMatch) {
    const month = Number(slashMatch[2])
    const day = Number(slashMatch[3] || 1)
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${slashMatch[1]}-${pad2(month)}-${pad2(day)}`
    }
  }
  if (YEAR_ONLY_RE.test(text)) return `${text}-01-01`
  // Invalid NON-EMPTY value — blank it for manual correction (never invent).
  return ''
}

// Normalizes one entry's startDate/endDate pair (mirrors the backend
// vault_store ISO normalization for the Projects + POR storage sections).
// "Present" end dates of current entries survive untouched.
export const normalizeEntryDates = (item) => {
  if (!item || typeof item !== 'object') return item
  const next = { ...item }
  if ('startDate' in next) next.startDate = toIsoDateInput(next.startDate)
  if ('endDate' in next) next.endDate = toIsoDateInput(next.endDate)
  return next
}

export default toIsoDateInput