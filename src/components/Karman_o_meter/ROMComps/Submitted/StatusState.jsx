import React from 'react'
import { useContext } from 'react'
import { ROMContext } from '../../ROMContext'
const StatusState = ({ isAnalyzing }) => {
    const { processing, setProcessing } = useContext(ROMContext)
    
    return (
        <div className='flex items-center justify-center w-full h-full max-h-1/6 bg-black/50 rounded-t-2xl transition-all duration-500 ease-in-out'>
            {isAnalyzing ? (
                <div className='flex items-center gap-4 font-[Freeman] text-[4vw] text-white'>
                    Analysing...
                    <span className='loading-buffering-symbol animate-pulse'>...</span>
                </div>
            ) : (
                <span className='font-[Freeman] text-[4vw] text-white'>Done!</span>
            )}
        </div>
    )
}

export default StatusState