// Subphase 2A — Sandhaan (search / discovery) landing screen. The full
// product ships in a later phase; until then this themed "Under
// Construction" view keeps the /sandhaan route (and the VyaparSearch brand
// suffix) alive instead of falling through to the 404 screen.

const Sandhaan = () => {
  return (
    <div className='min-h-[calc(100vh-5rem)] w-full bg-gradient-to-br from-[#0f2027] via-[#203a43] to-[#2c5364] flex flex-col items-center justify-center gap-4 px-6 py-10 font-[Braah_One] text-white'>
      <p className='text-6xl'>🔍</p>
      <h1 className='text-center text-[43px] leading-tight'>
        Sandhaan <span className='text-purple-500'>— Under Construction</span>
      </h1>
      <p className='max-w-lg text-center font-[Sedgwick_Ave] text-white/60'>
        Smart search across talent is being crafted. Sandhaan will soon surface
        the right recruits for the right roles — check back soon!
      </p>
    </div>
  )
}

export default Sandhaan