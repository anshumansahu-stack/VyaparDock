// FINAL v2 — Tab 3: Cover Letter Storage. The backend schema + endpoints
// (POST /api/vault/artifacts/cover-letter, savedCoverLetters bucket) are
// already LIVE; this tab renders the clean, on-brand "Under Construction —
// Coming Soon" placeholder until the tailored cover-letter generator ships.
const CoverLetterTab = ({ count = 0 }) => (
  <section className='flex flex-col items-center gap-4 rounded-3xl border border-white/10 bg-slate-900/70 p-10 text-center backdrop-blur-sm'>
    <span className='text-5xl' aria-hidden='true'>🚧</span>
    <h2 className='font-[Poppins] text-xl font-bold text-white'>Under Construction — Coming Soon</h2>
    <p className='max-w-md text-sm leading-relaxed text-white/55'>
      Tailored cover letters generated from your Master Vault and saved resumes
      will appear here soon — the storage backend
      {count > 0 ? ` already holds ${count} saved letter${count === 1 ? '' : 's'}` : ' is already live'}
      , waiting for the generator.
    </p>
    <span className='rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-white/50'>
      ✉️ Cover Letter Storage · {count} / 10 saved
    </span>
  </section>
)

export default CoverLetterTab