import { useContext } from 'react'
import { DataContext } from '../../DataContext'

// ---------------------------------------------------------------------------
// Phase 5 — Template-aware section headings (real selectable vector text):
//   classic → bold uppercase EB Garamond (Alexander J. Chen style)
//   modern  → bold uppercase Inter in deep slate with a short teal accent
//             underline bar (Sarah K. Martinez style)
//   minimal → wide letter-spaced uppercase Inter, small & quiet
//             (Marcus Vance style)
// cqw sizes scale with the @container sheet; the 194mm A4 @media print lock
// keeps them crisp in the vector export (print-color-adjust: exact is
// inherited, so the teal underline bar prints crisply).
// ---------------------------------------------------------------------------
const SANS = 'font-[Inter,ui-sans-serif,system-ui,sans-serif]'
const SERIF = 'font-[EB_Garamond,Georgia,serif]'

const TitleField = (props) => {
  const ctx = useContext(DataContext) || {}
  const template = ctx.selectedTemplate || 'classic'

  if (template === 'modern') {
    return (
      <div className={'flex flex-col items-start gap-[0.35cqw] ' + (props.className || '')}>
        <span className={SANS + ' text-[2cqw] font-bold uppercase tracking-wide text-slate-900 print:text-slate-900'}>
          {props.title}
        </span>
        <span aria-hidden='true' className='block h-[2px] w-8 bg-teal-600 print:bg-teal-600' />
      </div>
    )
  }

  if (template === 'minimal') {
    // Purification (Task 3) — Executive Minimal section headings render in
    // Lora 600: the exec-minimal-heading marker (index.css) scopes the Lora
    // family to minimal headings only, so the Inter utility is dropped here
    // (Classic Serif + Modern Teal headings stay untouched).
    return (
      <div className={'exec-minimal-heading text-[1.5cqw] font-semibold uppercase tracking-[0.16em] text-slate-800 print:text-slate-900 ' + (props.className || '')}>
        {props.title}
      </div>
    )
  }

  // classic (default): bold uppercase classic serif.
  return (
    <div className={SERIF + ' text-[2.1cqw] font-bold uppercase tracking-wide text-black print:text-black ' + (props.className || '')}>
      {props.title}
    </div>
  )
}

export default TitleField