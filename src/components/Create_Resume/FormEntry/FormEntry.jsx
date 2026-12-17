import React, { useContext } from 'react'
import LiveScore from './FEComponents/LiveScore'
import { Outlet } from 'react-router'
import { useLocation } from 'react-router'
import Stepper from './FEComponents/Stepper/Stepper'
import { DataContext } from '../DataContext'
import { countVerifyTokens } from './FEComponents/aiDraftUtils'

// Left half of the balanced 50/50 Step-by-Step builder (Phase 4):
// a sleek dark glassmorphic slate column — <LiveScore /> and the compact
// amber [VERIFY] counter pill pinned on top, the step form inside an
// independently scrollable body (the ONLY scrolling region), and the
// <Stepper /> pinned cleanly at the bottom. The column is viewport-locked
// (lg:h-full inside the 50/50 row); the @media print rules for
// .form-shell / .form-body in src/index.css flatten it for the A4 export.
// All existing form fonts (EB_Garamond headings/labels, TextEntry /
// DateEntry / TextAreaEntry / TagInput) and the GarudFieldButton inline
// actions inside the OutletComps remain untouched.

const FormEntry = () => {
  const location=useLocation()
  const isLastIndex=location.pathname.endsWith('/view_form')
  const { liveData } = useContext(DataContext) || {}
  const verifyCount = countVerifyTokens(liveData)
  return (
    <div className={"form-shell w-full lg:w-1/2 h-full min-h-0 flex flex-col overflow-hidden bg-slate-900/80 backdrop-blur-md border border-slate-700/60 rounded-2xl shadow-2xl p-5 " + (isLastIndex? 'lg:w-full!':'')}>
        <LiveScore></LiveScore>
        {/* Compact amber [VERIFY] counter pill — pinned under LiveScore so
            unverified Garud additions are spotted while stepping through. */}
        {verifyCount > 0 && (
          <div className="no-print shrink-0 mt-2 flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-[11px] font-semibold text-amber-100 md:text-xs">
            <span className="shrink-0 rounded border border-amber-300/50 bg-amber-400/20 px-1 font-bold text-amber-200">[VERIFY]</span>
            <span>
              {verifyCount} unverified Garud item{verifyCount > 1 ? 's' : ''} in this draft — review them while stepping
              through, or ask 🦅 Garud to polish before exporting.
            </span>
          </div>
        )}
        {/* Internal scroll region: only this body scrolls; LiveScore &
            Stepper stay pinned. */}
        <div className="form-body w-full min-h-0 flex-1 overflow-y-auto no-scrollbar pr-1 mt-2">
          <Outlet/>
        </div>
        {/* Stepper sits directly below the scrollable form body with a tight
            mt/pt separator — zero dead vertical gap. */}
        <div className="mt-3 pt-3 border-t border-slate-700/50 w-full shrink-0">
          <Stepper></Stepper>
        </div>
    </div>
  )
}

export default FormEntry