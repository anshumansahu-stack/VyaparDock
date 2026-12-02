import React, { useState, useEffect } from 'react'
import hook from '../../../../assets/ResumeOMeter/hook.png'
import meter from '../../../../assets/ResumeOMeter/meter.png'
import ROMScore from './ROMScore'
import { useContext } from 'react'
import { ROMContext } from '../../ROMContext'

const ResumeMeter = ({ isAnalyzing }) => {
  let { obtainedScore } = useContext(ROMContext);
  const [displayedScore, setDisplayedScore] = useState(0);
  
  if(obtainedScore < 0 || obtainedScore > 10){
    obtainedScore = 0;
  }
  
  // Animate the score counter
  useEffect(() => {
    if (!isAnalyzing) {
      let start = 0;
      const end = obtainedScore * 10;
      const duration = 2000; // Animation duration in ms
      const stepTime = 50; // Time between steps in ms
      const steps = duration / stepTime;
      const increment = (end - start) / steps;
      
      let currentStep = 0;
      const timer = setInterval(() => {
        currentStep++;
        setDisplayedScore(start + increment * currentStep);
        if (currentStep >= steps) {
          clearInterval(timer);
          setDisplayedScore(end);
        }
      }, stepTime);
    } else {
      setDisplayedScore(0);
    }
  }, [isAnalyzing, obtainedScore]);

  const leftRange = 120;
  const rightRange = 120;
  const totalSpan = leftRange + rightRange;
  const rotateVal = (obtainedScore / 10) * totalSpan;
  let ActualRotation = 0;
  let counterClockwise = true;
  if (rotateVal < leftRange) {
    ActualRotation = Math.ceil(leftRange - rotateVal);
  }
  else {
    counterClockwise = false;
    ActualRotation = Math.ceil(rotateVal - rightRange);
  }

  return (
    <div className={`grid grid-rows-1 grid-cols-1 bg-cover bg-center bg-no-repeat relative transition-all duration-500 ease-in-out`}>
      <img 
        src={meter}
        alt='meter'
        className='col-start-1 row-start-1 z-10 h-35 w-auto'
      />
      <img 
        src={hook} 
        alt='hook' 
        style={{ transform: `rotate(${counterClockwise ? -ActualRotation : ActualRotation}deg)` }} 
        className={`col-start-1 row-start-1 z-20 h-22 w-auto absolute bottom-13 left-19.5 transition-all duration-2000 ease-in-out origin-[50%_94.7%]`}
      />
      <ROMScore obtainedScore={displayedScore} />
    </div>
  )
}

export default ResumeMeter