import React from 'react'

// Hero headline — dominant display type with a subtle accent on "Ready?",
// matching the "Audit Report" accent on the results page.
const WelcomeText = () => {
  return (
    <h1 className="text-center font-['Poppins'] text-4xl font-extrabold tracking-tight text-white sm:text-5xl md:text-6xl">
      Vyapar-
      <span className='bg-gradient-to-r from-teal-300 to-indigo-300 bg-clip-text text-transparent'>
        Ready?
      </span>
    </h1>
  )
}

export default WelcomeText