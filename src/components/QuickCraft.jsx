// Subphase 2A — QuickCraft workspace placeholder. The visual drag & drop CV
// builder (saved skills & projects → live A4 sheet) lands here in Subphase
// 2D. Clean themed shell matching the app's dark slate-teal gradient
// language and the ~5rem Navbar height budget used by the builder shell.

const QuickCraft = () => {
  return (
    <div className='min-h-[calc(100vh-5rem)] w-full bg-gradient-to-br from-[#0f2027] via-[#203a43] to-[#2c5364] flex flex-col items-center justify-center gap-5 px-6 py-10'>
      <span className='inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/15 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-amber-200'>
        🚧 Coming in Subphase 2D
      </span>
      <h1 className='font-[Poppins] text-4xl font-bold text-white md:text-5xl'>
        Quick<span className='text-purple-400'>Craft</span>
      </h1>
      <p className='max-w-xl text-center text-sm leading-relaxed text-white/60 md:text-base'>
        Assemble your CV visually by dragging saved skills &amp; projects onto
        a live A4 sheet. The QuickCraft canvas is reserved for Subphase 2D —
        until then, the Manual Builder has you covered.
      </p>
      {/* Mock A4 sheet — visual anchor for the future drag & drop workspace */}
      <div className='mt-2 flex h-64 w-44 items-center justify-center rounded-md border border-white/15 bg-white/5 shadow-2xl shadow-black/50 backdrop-blur-sm'>
        <span className='text-xs font-semibold tracking-widest text-white/30'>A4 · CANVAS</span>
      </div>
    </div>
  )
}

export default QuickCraft