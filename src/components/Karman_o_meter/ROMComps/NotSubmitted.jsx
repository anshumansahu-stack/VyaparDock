import React, { useContext, useEffect } from 'react'
import { useNavigate } from 'react-router'
import { ROMContext } from '../ROMContext'
import dispImage from '../../../assets/ResumeOMeter/image_1.png'

const NotSubmitted = () => {
  const navigate = useNavigate()
  const context = useContext(ROMContext)
  const analysis = context?.analysis

  // If results are already available (context/sessionStorage) on the input
  // page, hand over to the dedicated results page.
  useEffect(() => {
    if (analysis) {
      navigate('/karman-o-meter/results')
    }
  }, [analysis, navigate])

  return (
    <img src={dispImage} className='h-full w-auto ' alt='Karman-o-meter'/>
  )
}

export default NotSubmitted
