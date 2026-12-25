// Conditionally rendered, everywhere except view_form
import { useLocation, useNavigate } from 'react-router'
import Navbutton from './buttons/Navbutton.jsx'
import CreateResumeDropdown from './buttons/CreateResumeDropdown.jsx'
import AuthNavbarControls from './Auth/AuthNavbarControls.jsx'
import { TypeAnimation } from 'react-type-animation'

// Subphase 2A — brand morph map: "Vyapar" stays static while the suffix swaps
// per route (VyaparCraft / VyaparParse / VyaparSearch / VyaparDock). Legacy
// hyphenated paths redirect to the canonical underscore routes before ever
// reaching the Navbar, so only canonical prefixes are checked here.
const getSuffix = (pathname) => {
  // Phase 1 — /edit_resume is the canonical builder route; /create_resume
  // (and the hyphenated legacy paths) still morph the brand for the brief
  // moment before their <Navigate replace /> redirects land.
  if (
    pathname.startsWith('/quick_craft') ||
    pathname.startsWith('/edit_resume') ||
    pathname.startsWith('/create_resume')
  ) return 'Craft.';
  if (pathname.startsWith('/karman_o_meter')) return 'Parse.';
  if (pathname.startsWith('/sandhaan')) return 'Search.';
  return 'Dock.';
};

const Navbar = () => {

  const navigate = useNavigate()
  const location = useLocation()// Current URL
  if (location.pathname.endsWith('/view_form')) {
    return null;
  }
  const suffix=getSuffix (location.pathname)
  return (
    <div className='no-print bg-black/50 w-full min-h-18.25 relative flex flex-row justify-between items-end rounded-b-[15px]'>
      {/* Subphase 2B — the brand IS the home link (the standalone "Home"
          navbar item was removed); clicking Vyapar[Suffix] navigates to /. */}
      <button type='button' onClick={() => navigate('/')} aria-label='VyaparDock home'
        className=" font-['Freeman'] font-bold text-[43px] text-left pl-3 w-[10em] absolute cursor-pointer">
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
      </button>
      <div className=' flex justify-end gap-35 items-end h-full w-9/10 pl-15 pr-10  '>
        <div className=' px-2 pt-2 w-4/5 flex flex-row justify-end items-end gap-6 '>
          <CreateResumeDropdown></CreateResumeDropdown>
          <Navbutton className=' w-[12vw]' name="Karman-o-meter" path='/karman_o_meter'></Navbutton>
          <Navbutton className=' w-[7vw]' name="Sandhaan" path='/sandhaan'></Navbutton>
        </div>
        {/* Subphase 2B — Google sign-in (logged out) / avatar + completion
            ring + account dropdown (logged in). Replaces the old dead
            Login / Sign Up placeholder links; the Home + Hall of Recruits
            items were removed (the brand logo now navigates home). */}
        <div className=' px-2 w-50 flex flex-row justify-end items-end'>
          <AuthNavbarControls></AuthNavbarControls>
        </div>
      </div>
    </div>
  )
}

export default Navbar
