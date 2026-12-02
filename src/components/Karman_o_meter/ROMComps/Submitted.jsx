import React, { useState, useEffect } from 'react'
import StatusState from './Submitted/StatusState'
import ResumeMeter from './Submitted/ResumeMeter'
import CTA2 from '../../buttons/CTA2'
import ResumeDescription from './Submitted/ResumeDescription'
import MissingKeywords from './Submitted/MissingKeywords'
import MissingSkills from './Submitted/MissingSkills'
import ResumeSuggestion from './Submitted/ResumeSuggestion'


const Submitted = () => {
  const [isAnalyzing, setIsAnalyzing] = useState(true);
  
  // Simulate analysis process
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsAnalyzing(false);
    }, 3000); // Simulate a 3-second analysis
    
    return () => clearTimeout(timer);
  }, []);

    return (
    <div className='flex flex-col items-center justify-around h-full'>
      <StatusState isAnalyzing={isAnalyzing} />
      <div className='bg-blue-grad p-6 flex flex-col items-center justify-start h-auto rounded-b-2xl overflow-y-auto no-scrollbar gap-8 w-full max-w-md'>
        <div className='flex flex-wrap gap-6 justify-center items-center w-full'>
          <ResumeMeter isAnalyzing={isAnalyzing} />
          <ResumeDescription />
        </div>
        <ResumeSuggestion />
        <MissingKeywords />
        <MissingSkills />
        <div className='flex flex-row gap-4 w-full justify-center mt-8 pt-4 border-t border-white/20'>
          <CTA2 name='Take me to Resume Builder →' path='/create_resume/personal_details' />
          <CTA2 name='Share Output →' path='#' />
        </div>
      </div>
    </div>
  )
}

export default Submitted