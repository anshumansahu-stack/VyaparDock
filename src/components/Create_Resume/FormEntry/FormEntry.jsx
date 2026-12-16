import React from 'react'
import LiveScore from './FEComponents/LiveScore'
import { Outlet } from 'react-router'
import { useLocation } from 'react-router'
import Stepper from './FEComponents/Stepper/Stepper'

// HAs 3 components- Live score, the form where data needs to be entered, and a stepper scrollbar.


const FormEntry = () => {
  const location=useLocation()
  const isLastIndex=location.pathname.endsWith('/view_form')
  return (
    <div className={"form-shell w-2/3 min-h-[75vh] max-h-[85vh] flex flex-col justify-center items-center overflow-hidden " + (isLastIndex? 'min-h-full! max-h-none! w-[51vw]':'')}>
        <LiveScore></LiveScore>
        {/* Internal scroll region: long forms scroll here so the <Stepper />
            below stays pinned & accessible without clipping the background. */}
        <div className="form-body w-full min-h-0 flex-1 overflow-y-auto no-scrollbar">
          <Outlet/>
        </div>
        <Stepper></Stepper>
    </div>
  )
}

export default FormEntry