import React from 'react'
// Conditionally rendered, everywhere except view_form
import { useLocation } from 'react-router'
import Navbutton from './buttons/Navbutton.jsx'
import CreateResumeDropdown from './buttons/CreateResumeDropdown.jsx'
import { TypeAnimation } from 'react-type-animation'

// Subphase 2A — brand morph map: "Vyapar" stays static while the suffix swaps
// per route (VyaparCraft / VyaparParse / VyaparSearch / VyaparDock). Legacy
// hyphenated paths redirect to the canonical underscore routes before ever
// reaching the Navbar, so only canonical prefixes are checked here.
const getSuffix = (pathname) => {
  if (pathname.startsWith('/quick_craft') || pathname.startsWith('/create_resume')) return 'Craft.';
  if (pathname.startsWith('/karman_o_meter')) return 'Parse.';
  if (pathname.startsWith('/sandhaan')) return 'Search.';
  return 'Dock.';
};

const Navbar = () => {

  const location = useLocation()// Current URL
  if (location.pathname.endsWith('/view_form')) {
    return null;
  }
  const suffix=getSuffix (location.pathname)
  return (
    <div className='no-print bg-black/50 w-full min-h-18.25 relative flex flex-row justify-between items-end rounded-b-[15px]'>
      <p className=" font-['Freeman'] font-bold text-[43px] text-left pl-3 w-[6em] absolute">
        <TypeAnimation
          sequence={[
            'Vyapar',
            5000,
            'व्यापार',
            5000,
          ]}
          wrapper="span"
          speed={5}
          deletionSpeed={50}
          repeat={Infinity}
          cursor={false}
          className="font-['Freeman','Teko'] text-[43px] text-indigo-100"
        />
        {/* Keyed remount replays the suffix-swap CSS animation on every
            route-driven suffix change (Dock. → Craft./Parse./Search.). */}
        <span key={suffix} className="text-purple-500 inline-block animate-suffix-swap">{suffix}</span>
      </p>
      <div className=' flex justify-end gap-35 items-end h-full w-9/10 pl-15 pr-10  '>
        <div className=' px-2 pt-2 w-4/5 flex flex-row justify-end items-end gap-6 '>
          <Navbutton className=' w-[5vw]' name="Home" path='/'></Navbutton>
          <CreateResumeDropdown></CreateResumeDropdown>
          <Navbutton className=' w-[11vw]' name="Hall of Recruits" path='/hall_of_recruits'></Navbutton>
          <Navbutton className=' w-[12vw]' name="Karman-o-meter" path='/karman_o_meter'></Navbutton>
          <Navbutton className=' w-[7vw]' name="Sandhaan" path='/sandhaan'></Navbutton>
        </div>
        <div className=' px-2 w-50 flex flex-row justify-between'>
          <Navbutton className='' name="Login" path='/login'></Navbutton>
          <Navbutton className='' name="Sign Up" path='/sign_up'></Navbutton>
        </div>
      </div>
    </div>
  )
}

export default Navbar
