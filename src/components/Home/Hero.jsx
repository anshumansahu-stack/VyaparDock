import React from 'react'
import CTA1 from '../buttons/CTA1'
import herobg from '../../assets/hero_bg.png'
import { useState } from 'react'

const Hero = ({ onOpenChooser }) => {
  const getRandomNumber = () => Math.floor(Math.random() * 6)
  const heroLines=['Kickstart your career in today\'s corporate world!','Your first opportunity starts with a stronger resume.','Step into your future—one application at a time.','Build your resume. Find your fit. Start your career.','From job seeker to job-ready—let’s get you started.','Make your first impression count. Launch your career with confidence.']
  const [heroLine]=useState(()=>heroLines[getRandomNumber()])
  // This is called a lazy initializer. The effect is that this `useState` only runs on the initial render. 
  return (
    <div style={{ backgroundImage: `url(${herobg})`, backgroundSize: 'cover', backgroundPosition: 'center' }} className='flex flex-col items-center rounded-[45px] justify-center h-[32rem] w-[75vw] px-[5%] pt-10 gap-25 mt-4 max-w-[95%]'>
      <p style={{ textShadow: '3px 3px 4px black', WebkitTextStroke: '1px black'}} className='text-white font-[Sedgwick_Ave] font-bold text-[3.5em] text-center w-[100%] animate-bounce h-[2.5em]'>{heroLine}</p>
      <div className='flex justify-between w-full '>
        <CTA1 name="Analyse my Resume →" className=" text-[23px]" path='/karman_o_meter'></CTA1>
        {/* Subphase 2A — opens the QuickCraft vs Manual Builder mode chooser
            instead of navigating straight into the builder. */}
        <CTA1 name="Make a Resume →" className=" text-[23px]" onClick={onOpenChooser}></CTA1>
      </div>
    </div>
  )
}

export default Hero

// linear-gradient(90deg, #3F2B96 0%, #A8C0FF 100%)