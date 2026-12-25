import React, { useContext } from 'react'
import { DataContext } from '../../../DataContext'

// ---------------------------------------------------------------------------
// Phase 5 — Three genuinely distinct, ATS-friendly header designs driven by
// DataContext.selectedTemplate (all rendered as real selectable vector text):
//   classic (Alexander J. Chen style) — centered uppercase EB Garamond name,
//     single centered pipe-separated contact line, crisp 2px black bottom rule.
//   modern  (Sarah K. Martinez style) — left-aligned Inter extrabold uppercase
//     name inside a thick teal vertical accent bar, bullet-separated contact
//     row underneath, subtle slate-200 divider.
//   minimal (Marcus Vance style) — left-aligned editorial EB Garamond name with
//     a tracked uppercase currRole subtitle, thin 1px slate-300 rule, then a
//     pipe-separated contact line below. Generous top breathing room.
// The legacy icon-based HeaderComponents (Name/Role/Phone/...) are no longer
// mounted here — contact data renders as one clean text line so ATS parsers
// read it reliably. Empty fields are dropped so no stray separators appear.
// ---------------------------------------------------------------------------
const clean = (value) => (typeof value === 'string' && value.trim() !== '' ? value.trim() : '')

const SERIF = 'font-[EB_Garamond,Georgia,serif]'
const SANS = 'font-[Inter,ui-sans-serif,system-ui,sans-serif]'

const Header = () => {
    const ctx = useContext(DataContext) || {}
    const liveData = ctx.liveData || {}
    const template = ctx.selectedTemplate || 'classic'

    const fullName = [clean(liveData.firstname), clean(liveData.lastname)].filter(Boolean).join(' ')
    const role = clean(liveData.currRole)
    const roleOrg = [role, clean(liveData.currOrg)].filter(Boolean).join(' · ')

    // Contact segments in ATS-friendly order: City | Phone | Alt | Email |
    // Org. Email | GitHub | LinkedIn. The OPTIONAL organisationalEmail (Phase 1)
    // renders directly after the primary email and is dropped cleanly when
    // blank (filter(Boolean) — no stray separators). GitHub/LinkedIn stay
    // clickable anchors on screen.
    const github = clean(liveData.github)
    const linkedin = clean(liveData.linkedin)
    const contactNodes = [
        clean(liveData.city),
        clean(liveData.phone),
        clean(liveData.altphone),
        clean(liveData.email),
        clean(liveData.organisationalEmail),
        github ? 'GitHub' : '',
        linkedin ? 'LinkedIn' : '',
    ].filter(Boolean)

    const isModern = template === 'modern'
    const isMinimal = template === 'minimal'
    const separator = isModern ? '•' : '|'

    // Subphase 2D — optional single photo / college logo (top-right corner).
    // Rendered ONLY on the two left-aligned header templates (modern/minimal);
    // the centered classic template has no image slot (QuickCraft disables the
    // bubble there and the handoff omits the image). Backward compatible: no
    // imageUrl in liveData (every v1 consumer) → nothing renders.
    // Purification (Task 4) — the image is NO LONGER absolutely positioned:
    // it rides as a `shrink-0` flex sibling of the `min-w-0 flex-1` left text
    // column, so long contact/email/link lines wrap INSIDE the column before
    // ever reaching the image — in the screen preview AND the @media print
    // PDF export (flex rows paginate identically in both).
    const imageUrl = clean(liveData.imageUrl)
    const headerImage = imageUrl && (isModern || isMinimal) ? (
        <div className='shrink-0'>
            <img
                src={imageUrl}
                alt=''
                className='h-[8.5cqw] w-[8.5cqw] rounded-md border border-slate-200 object-cover print:border-slate-300'
            />
        </div>
    ) : null

    const contactRow = contactNodes.length === 0 ? null : (
        <div className='flex flex-wrap items-center gap-y-[0.3cqw] text-[1.6cqw] leading-snug text-slate-800 print:text-black'>
            {contactNodes.map((node, i) => {
                const isLink = node === 'GitHub' || node === 'LinkedIn'
                const href = node === 'GitHub' ? github : node === 'LinkedIn' ? linkedin : ''
                return (
                    <React.Fragment key={i}>
                        {i > 0 && (
                            <span aria-hidden='true' className='mx-[0.7cqw] text-slate-400 print:text-slate-500'>{separator}</span>
                        )}
                        {isLink ? (
                            <a href={href} target='_blank' rel='noreferrer' className='hover:underline underline-offset-2'>{node}</a>
                        ) : node}
                    </React.Fragment>
                )
            })}
        </div>
    )

    // ---- classic: centered serif name + pipe contacts + bold black rule ----
    if (!isModern && !isMinimal) {
        return (
            <div className={`w-full flex flex-col items-center text-center break-inside-avoid ${SERIF} border-b-2 border-black pb-[1cqw] mb-[0.9cqw]`}>
                {fullName && (
                    <div className='font-bold uppercase tracking-wide text-[3.2cqw] leading-tight text-black print:text-black'>{fullName}</div>
                )}
                {roleOrg && (
                    <div className='mt-[0.3cqw] text-[1.8cqw] text-slate-700 print:text-black'>{roleOrg}</div>
                )}
                {contactRow && <div className='mt-[0.8cqw] flex w-full justify-center'>{contactRow}</div>}
            </div>
        )
    }

    // ---- modern: left-aligned Inter name inside a teal accent block ----
    // Purification (Task 4) — the top block is a flex row: left text column
    // (`flex-1 min-w-0`: name block + contact row) + `shrink-0` image.
    if (isModern) {
        return (
            <div className={`w-full flex flex-col items-start text-left break-inside-avoid ${SANS} border-b border-slate-200 pb-[1cqw] mb-[0.9cqw]`}>
                <div className='flex w-full items-start justify-between gap-4'>
                    <div className='min-w-0 flex-1'>
                        <div className='border-l-4 border-teal-600 pl-[1.5cqw]'>
                            {fullName && (
                                <div className='font-extrabold uppercase tracking-tight text-[3cqw] leading-tight text-slate-900 print:text-slate-900'>{fullName}</div>
                            )}
                            {roleOrg && (
                                <div className='mt-[0.2cqw] text-[1.7cqw] font-medium text-slate-600 print:text-slate-700'>{roleOrg}</div>
                            )}
                        </div>
                        {contactRow && <div className='mt-[0.9cqw] w-full'>{contactRow}</div>}
                    </div>
                    {headerImage}
                </div>
            </div>
        )
    }

    // ---- minimal: editorial Lora name + tracked role subtitle + thin rule ----
    // Purification — Task 3: the Name renders in Lora 700 via the
    // exec-minimal-heading marker (index.css scopes Lora to minimal headings;
    // the root drops the Inter utility so body/contact text inherits the
    // template's IBM Plex Sans). Task 4: same flex-row structure as modern.
    return (
        <div className='w-full flex items-start justify-between gap-4 break-inside-avoid pt-[1.6cqw]'>
            <div className='min-w-0 flex-1'>
                {fullName && (
                    <div className='exec-minimal-heading font-bold uppercase tracking-[0.06em] text-[3cqw] leading-tight text-slate-900 print:text-black'>{fullName}</div>
                )}
                {role && (
                    <div className='mt-[0.5cqw] text-[1.3cqw] font-semibold uppercase tracking-[0.16em] text-slate-500 print:text-slate-600'>{role}</div>
                )}
                <div className='mt-[1cqw] w-full border-b border-slate-300' />
                {contactRow && <div className='mt-[0.8cqw] w-full'>{contactRow}</div>}
            </div>
            {headerImage}
        </div>
    )
}

export default Header