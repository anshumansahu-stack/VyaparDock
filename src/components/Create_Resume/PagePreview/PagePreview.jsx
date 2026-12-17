import React from 'react'
import Page from './PageComponent/Page'
import TemplateSwitcher from './TemplateSwitcher'
import { useLocation } from 'react-router'

// Right half of the balanced 50/50 Step-by-Step builder (Phase 4):
// <TemplateSwitcher /> pinned on top and the live full-scale <Page />
// preview scrolling independently inside the viewport-locked glass column.
// Hidden on /view_form (which renders <Page /> full-width through
// FormEntry) and during print — the A4 .papertoprint sheet inside this
// preview must never duplicate the printed copy (the 194mm @media print
// rules in src/index.css remain 100% intact).
const PagePreview = () => {
  const location=useLocation()

  if (location.pathname.endsWith('/view_form')) {
    return null;
  }
  return (
    <div className="no-print w-full lg:w-1/2 lg:h-full min-h-0 flex flex-col bg-slate-900/50 backdrop-blur-sm border border-slate-700/50 rounded-2xl p-4 shadow-2xl">
      <TemplateSwitcher className="mx-auto shrink-0" />
      <Page className="mt-3 flex-1 min-h-0! overflow-y-auto rounded-xl shadow-lg" />
    </div>
  )
}

export default PagePreview