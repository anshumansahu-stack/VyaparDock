import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import Page from './PageComponent/Page'
import TemplateSwitcher from './TemplateSwitcher'
import { useLocation } from 'react-router'
import { DataContext } from '../DataContext'

// Right half of the balanced 50/50 Step-by-Step builder (Phase 4) + Subphase 2E:
// the REAL-TIME Page-Count & Overflow Indicator banner pinned on top (matching
// the QuickCraft workspace badge style — green "Page 1 of 1 — Fits A4" within
// one page, amber/rose "⚠ Page Overflow (N Pages) — Consider trimming or using
// Brief mode" beyond it), <TemplateSwitcher /> and the live full-scale <Page />
// preview scrolling SMOOTHLY (overflow-y-auto + scroll-smooth) inside the
// viewport-locked glass column.
// Hidden on /view_form (which renders <Page /> full-width through FormEntry)
// and during print — the A4 .papertoprint sheet inside this preview must never
// duplicate the printed copy (the 194mm @media print rules in src/index.css
// remain 100% intact).
//
// Page-count heuristic (identical to the QuickCraft workspace badge): one A4
// page box at the sheet's rendered width is width × 1123/794 (794 × 1123 px
// @96dpi), so the overflow count is ceil(scrollHeight ÷ that page height).
const A4_PAGE_RATIO = 1123 / 794

const PagePreview = ({ topSlot = null }) => {
  const location = useLocation()
  const { liveData, selectedTemplate } = useContext(DataContext) || {}
  const sheetWrapRef = useRef(null)
  const [pageCount, setPageCount] = useState(1)

  // Measure the live sheet: scrollHeight (full rendered content) vs one A4
  // page box at the sheet's current width. Refs + setPageCount are stable, so
  // the callback is dependency-free and lint-clean under exhaustive-deps.
  const measurePages = useCallback(() => {
    const wrap = sheetWrapRef.current
    if (!wrap) return
    const sheet = wrap.querySelector('.papertoprint')
    if (!sheet) return
    const pageHeight = sheet.clientWidth * A4_PAGE_RATIO
    if (!pageHeight) return
    setPageCount(Math.max(1, Math.ceil(sheet.scrollHeight / pageHeight)))
  }, [])

  // Re-measure on every content/template change (rAF keeps the setState out
  // of the effect body) AND on window resize (the 50/50 column reflows).
  const measureKey = useMemo(() => JSON.stringify(liveData ?? {}), [liveData])
  useEffect(() => {
    const frame = requestAnimationFrame(measurePages)
    return () => cancelAnimationFrame(frame)
  }, [measureKey, selectedTemplate, measurePages])
  useEffect(() => {
    window.addEventListener('resize', measurePages)
    return () => window.removeEventListener('resize', measurePages)
  }, [measurePages])

  if (location.pathname.endsWith('/view_form')) {
    return null;
  }

  const overflow = pageCount > 1
  return (
    <div className="no-print w-full lg:w-1/2 lg:h-full min-h-0 flex flex-col bg-slate-900/50 backdrop-blur-sm border border-slate-700/50 rounded-2xl p-4 shadow-2xl">
      {/* ---- Phase 6 (Task 3) — optional contextual slot directly above the
           live A4 paper: the /edit_resume "Load from Saved Resumes"
           quick-action pill (home_create arrivals only). null = nothing. ---- */}
      {topSlot}
      {/* ---- Top Page-Count & Overflow Indicator (Subphase 2E) ---- */}
      <div className="flex shrink-0 items-center justify-center" role="status" aria-live="polite">
        <span
          title={overflow ? 'The rendered A4 content exceeds one page' : 'Everything fits on one A4 page'}
          className={
            'rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ' +
            (overflow
              ? pageCount >= 3
                ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                : 'border-amber-400/50 bg-amber-500/15 text-amber-200'
              : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200')
          }
        >
          {overflow
            ? `⚠ Page Overflow (${pageCount} Pages) — Consider trimming or using Brief mode`
            : 'Page 1 of 1 — Fits A4'}
        </span>
      </div>
      <TemplateSwitcher className="mx-auto mt-2 shrink-0" />
      <div ref={sheetWrapRef} className="flex min-h-0 flex-1 flex-col">
        <Page className="mt-3 flex-1 min-h-0! overflow-y-auto scroll-smooth rounded-xl shadow-lg" />
      </div>
    </div>
  )
}

export default PagePreview