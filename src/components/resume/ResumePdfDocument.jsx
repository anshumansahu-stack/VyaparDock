import { Document, Image, Link, Page, Text, View } from '@react-pdf/renderer'

// ---------------------------------------------------------------------------
// VECTOR-PDF — the @react-pdf/renderer vector resume document. This is the
// ONLY export path behind every "Download PDF ↓" button (EditResume builder
// Stepper, /view_form action bar): a TRUE vector PDF with selectable,
// searchable, ATS/Karman-parseable text — NO window.print(), NO print dialog,
// NO html2canvas/canvas rasterization anywhere.
//
// Font rules (valid ToUnicode text extraction):
//   • classic (Classic Serif)  → PDF built-in Times-Roman / Times-Bold /
//                                Times-Italic (the EB Garamond voice maps to
//                                the canonical serif built-in).
//   • modern  (Modern Teal)    → built-in Helvetica / Helvetica-Bold /
//                                Helvetica-Oblique with the teal-600 accent.
//   • minimal (Executive
//     Minimal)                 → Times-Bold editorial headings over a
//                                Helvetica body (the Lora + IBM Plex Sans
//                                pairing, built-in equivalent).
//   Built-in (base-14) families need NO embedded font file, so their
//   ToUnicode character maps are 100% deterministic. .woff2 URLs and Google
//   Fonts CSS links are NEVER passed to @react-pdf/renderer (they break
//   ToUnicode mapping) — if custom fonts are ever bundled they must be .ttf
//   files under public/fonts/ registered via Font.register().
//
// Field names, section order, date formatting and the header/contact rules
// mirror the on-screen preview EXACTLY (Page.jsx SECTION_ORDER, Header.jsx
// contact pipeline, the DateBlock formatResumeDate, and every section
// component's hasContent gate) — probed against the real codebase, nothing
// invented. The file exports ONLY the component (react-refresh-quiet).
// ---------------------------------------------------------------------------

const str = (value) => (typeof value === 'string' ? value.trim() : '')

// Byte-identical to the preview DateBlock formatters (Education/Experience/
// Projects/PoR DateBlock.jsx): YYYY-MM-DD → "Mon YYYY", "Present" passes
// through, strings without "-" pass through untouched, " - " joins.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const formatResumeDate = (dateString) => {
  if (!dateString) return ''
  if (dateString === 'Present') return 'Present'
  if (!dateString.includes('-')) return dateString
  try {
    const [year, month] = dateString.split('-')
    const monthIndex = parseInt(month, 10) - 1
    if (monthIndex >= 0 && monthIndex < 12) return `${MONTHS[monthIndex]} ${year}`
    return dateString
  } catch {
    return dateString
  }
}
const formatRange = (start, end) => {
  const from = formatResumeDate(start)
  const to = formatResumeDate(end)
  if (from && to) return `${from} - ${to}`
  return from || to
}

const normalizeUrl = (value) => {
  const url = str(value)
  if (!url) return ''
  return /^https?:\/\//i.test(url) ? url : `https://${url}`
}
// Canonical section registry — the six printable sections keyed by the
// template-order vocabulary Page.jsx uses, mapped onto the exact 20-key
// create_resume draft schema (step6 TOP_LEVEL_KEYS) + their on-screen titles.
const SECTION_TITLES = {
  education: 'Education',
  experience: 'Experience',
  projects: 'Projects',
  technicalskills: 'Technical Skills',
  responsibilities: 'Positions of Responsibility',
  achievements: 'Achievements',
}
const SECTION_DATA_KEYS = {
  education: 'education',
  experience: 'experiences',
  projects: 'projects',
  technicalskills: 'technicalskills',
  responsibilities: 'responsibilities',
  achievements: 'achievementsandcertifications',
}

// IDENTICAL to Page.jsx SECTION_ORDER (the canonical per-template visual
// order): classic → education-first, modern → experience-first,
// minimal → experience & skills-forward.
const TEMPLATE_SECTION_ORDER = {
  classic: ['education', 'experience', 'projects', 'technicalskills', 'responsibilities', 'achievements'],
  modern: ['experience', 'technicalskills', 'education', 'projects', 'responsibilities', 'achievements'],
  minimal: ['experience', 'technicalskills', 'projects', 'education', 'responsibilities', 'achievements'],
}

// Built-in font pairings + solid hex inks (zero alpha, zero gradients).
const TEMPLATES = {
  classic: {
    body: 'Times-Roman', bold: 'Times-Bold', italic: 'Times-Italic',
    bodyColor: '#000000', accent: '#000000', muted: '#000000',
  },
  modern: {
    body: 'Helvetica', bold: 'Helvetica-Bold', italic: 'Helvetica-Oblique',
    bodyColor: '#0f172a', accent: '#0d9488', muted: '#475569',
  },
  minimal: {
    body: 'Helvetica', bold: 'Times-Bold', italic: 'Helvetica-Oblique',
    bodyColor: '#0f172a', accent: '#334155', muted: '#64748b',
  },
}

// Per-section hasContent gates — mirror the preview components' empty-row
// rules exactly (a section with no real content is skipped cleanly).
const SECTION_HAS_CONTENT = {
  education: (item) => Boolean(str(item.organisation) || str(item.degree) || str(item.studyboard) || str(item.startDate) || str(item.endDate) || str(item.cgpa)),
  experience: (item) => Boolean(str(item.jobtitle) || str(item.jobstate) || str(item.employer) || str(item.startDate) || str(item.endDate) || str(item.jobcity) || str(item.jobdescription)),
  projects: (item) => Boolean(str(item.projecttitle) || (Array.isArray(item.skillstack) && item.skillstack.length > 0) || str(item.startDate) || str(item.endDate) || str(item.projectdescription) || str(item.proofUrl)),
  technicalskills: (item) => Boolean(str(item.category) || (Array.isArray(item.skillList) && item.skillList.some((skill) => str(skill)))),
  responsibilities: (item) => Boolean(str(item.position) || str(item.organisation) || str(item.startDate) || str(item.endDate) || str(item.posdescription)),
  achievements: (item) => Boolean(str(item.achtitle) || str(item.achdesc)),
}

// Multi-line description bodies (jobdescription / projectdescription /
// posdescription are whitespace-pre-line strings in the preview): split on
// newlines so every line is its own deterministic text run.
const descLines = (value) =>
  (typeof value === 'string' ? value : '').split('\n').map((line) => line.trim())
const ResumePdfDocument = ({ resumeData, template = 'classic', sectionOrder = null }) => {
  const data = resumeData && typeof resumeData === 'object' ? resumeData : {}
  const tpl = TEMPLATES[template] ? template : 'classic'
  const fonts = TEMPLATES[tpl]

  // Dynamic section ordering: an explicit sectionOrder (the Vault unit's
  // persisted deriveSectionOrder snapshot rides resumeData.sectionOrder) wins
  // when it names known sections; otherwise the per-template canonical order.
  const order =
    Array.isArray(sectionOrder) && sectionOrder.some((key) => Object.hasOwn(SECTION_TITLES, key))
      ? sectionOrder.filter((key) => Object.hasOwn(SECTION_TITLES, key))
      : TEMPLATE_SECTION_ORDER[tpl]

  // ---- Header data (Header.jsx contact pipeline, byte-identical) ----------
  const fullName = [str(data.firstname), str(data.lastname)].filter(Boolean).join(' ')
  const roleOrg = [str(data.currRole), str(data.currOrg)].filter(Boolean).join(' · ')
  const github = normalizeUrl(data.github)
  const linkedin = normalizeUrl(data.linkedin)
  const email = str(data.email)
  const organisationalEmail = str(data.organisationalEmail)
  const phone = str(data.phone)
  const altphone = str(data.altphone)

  const contactNodes = []
  const pushText = (label) => {
    if (label) contactNodes.push({ key: `t${contactNodes.length}`, label })
  }
  const pushLink = (label, href) => {
    if (label && href) contactNodes.push({ key: `l${contactNodes.length}`, label, href })
  }
  pushText(str(data.city))
  pushLink(phone, phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : '')
  pushLink(altphone, altphone ? `tel:${altphone.replace(/[^\d+]/g, '')}` : '')
  pushLink(email, email ? `mailto:${email}` : '')
  pushLink(organisationalEmail, organisationalEmail ? `mailto:${organisationalEmail}` : '')
  pushLink('GitHub', github)
  pushLink('LinkedIn', linkedin)

  // The optional single top-right header image (max 1): Header.jsx renders
  // it ONLY on the two left-aligned header templates (modern/minimal); the
  // centered classic template has no image slot. The image is a shrink-0
  // flex sibling of the text column so contact lines wrap INSIDE the column
  // and never collide with it.
  const imageUrl = str(data.imageUrl)
  const headerImage =
    imageUrl && tpl !== 'classic' ? (
      <Image src={imageUrl} style={{ width: 72, height: 72, borderRadius: 4, marginLeft: 14, flexShrink: 0 }} />
    ) : null

  const separator = tpl === 'modern' ? '•' : '|'
  const contactLine =
    contactNodes.length > 0 ? (
      <Text style={{ fontSize: 9, color: fonts.muted, marginTop: 5, lineHeight: 1.5 }}>
        {contactNodes.map((node, index) => (
          <Text key={node.key}>
            {index > 0 ? `${separator} ` : ''}
            {node.href ? (
              <Link src={node.href}>
                <Text style={{ color: fonts.bodyColor }}>{node.label}</Text>
              </Link>
            ) : (
              node.label
            )}
          </Text>
        ))}
      </Text>
    ) : null

  // ---- Template-specific header bodies (Header.jsx voices) ----------------
  const nameStyle =
    tpl === 'classic'
      ? { fontFamily: fonts.bold, fontSize: 20, textTransform: 'uppercase', letterSpacing: 0.6, color: '#000000' }
      : tpl === 'modern'
        ? { fontFamily: fonts.bold, fontSize: 18, textTransform: 'uppercase', letterSpacing: 0.3, color: '#0f172a' }
        : { fontFamily: fonts.bold, fontSize: 18, textTransform: 'uppercase', letterSpacing: 1, color: '#0f172a' }
  // Every branch below assigns `header` (classic / modern / minimal) — no
  // initializer needed (no-useless-assignment).
  let header
  if (tpl === 'classic') {
    // Centered serif name + pipe contacts + crisp 2pt black bottom rule.
    header = (
      <View style={{ alignItems: 'center', paddingBottom: 8, marginBottom: 12, borderBottomWidth: 2, borderBottomColor: '#000000' }}>
        {fullName ? <Text style={nameStyle}>{fullName}</Text> : null}
        {roleOrg ? <Text style={{ fontFamily: fonts.body, fontSize: 11, color: '#000000', marginTop: 3 }}>{roleOrg}</Text> : null}
        {contactLine}
      </View>
    )
  } else if (tpl === 'modern') {
    // Left-aligned Helvetica name inside the teal accent bar, bullet contact
    // row, subtle slate-200 divider. The text column is flex:1 so long
    // contact lines wrap INSIDE it before ever reaching the image.
    header = (
      <View style={{ paddingBottom: 8, marginBottom: 12, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ borderLeftWidth: 4, borderLeftColor: fonts.accent, paddingLeft: 8 }}>
              {fullName ? <Text style={nameStyle}>{fullName}</Text> : null}
              {roleOrg ? <Text style={{ fontFamily: fonts.body, fontSize: 10.5, color: fonts.muted, marginTop: 2 }}>{roleOrg}</Text> : null}
            </View>
            {contactLine}
          </View>
          {headerImage}
        </View>
      </View>
    )
  } else {
    // Editorial Times-Bold name + tracked uppercase role + thin slate rule,
    // then the pipe contact line (minimal keeps its image slot in the code).
    header = (
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingTop: 6, marginBottom: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          {fullName ? <Text style={nameStyle}>{fullName}</Text> : null}
          {str(data.currRole) ? (
            <Text style={{ fontFamily: fonts.body, fontSize: 9, textTransform: 'uppercase', letterSpacing: 1.8, color: fonts.muted, marginTop: 4 }}>
              {str(data.currRole)}
            </Text>
          ) : null}
          <View style={{ borderBottomWidth: 1, borderBottomColor: '#cbd5e1', marginTop: 7 }} />
          {contactLine}
        </View>
        {headerImage}
      </View>
    )
  }

  // ---- Section heading (TitleField.jsx voices) -----------------------------
  const renderSectionTitle = (title) => {
    if (tpl === 'modern') {
      return (
        <View style={{ marginBottom: 7, marginTop: 4 }}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, color: '#0f172a' }}>{title}</Text>
          <View style={{ width: 32, height: 2, backgroundColor: fonts.accent, marginTop: 3 }} />
        </View>
      )
    }
    if (tpl === 'minimal') {
      return (
        <View style={{ marginBottom: 7, marginTop: 4 }}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 10, textTransform: 'uppercase', letterSpacing: 1.6, color: '#1e293b' }}>{title}</Text>
          <View style={{ borderBottomWidth: 0.8, borderBottomColor: '#cbd5e1', marginTop: 4 }} />
        </View>
      )
    }
    return (
      <View style={{ marginBottom: 7, marginTop: 4 }}>
        <Text style={{ fontFamily: fonts.bold, fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5, color: '#000000' }}>{title}</Text>
        <View style={{ borderBottomWidth: 1.2, borderBottomColor: '#000000', marginTop: 3 }} />
      </View>
    )
  }
  // ---- Shared entry primitives ---------------------------------------------
  const boldStyle = { fontFamily: fonts.bold, fontSize: 10, color: fonts.bodyColor }
  const italicStyle = { fontFamily: fonts.italic, fontSize: 9.5, color: fonts.bodyColor }
  const bodyStyle = { fontFamily: fonts.body, fontSize: 9.5, color: fonts.bodyColor, lineHeight: 1.45 }
  const rightColumnStyle = { alignItems: 'flex-end', flexShrink: 0, marginLeft: 10 }
  const entryStyle = { marginBottom: 7 }
  const rowStyle = { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }

  const renderDesc = (value) => {
    const lines = descLines(value)
    return lines.map((line, index) => (
      <Text key={`d${index}`} style={{ ...bodyStyle, marginTop: index === 0 ? 2 : 0 }}>
        {line}
      </Text>
    ))
  }

  const renderAddress = (city, state) => {
    const cityVal = str(city)
    const stateVal = str(state)
    if (!cityVal && !stateVal) return null
    // AddressBlock.jsx format: "city , state" (space-comma-space).
    return (
      <Text style={bodyStyle}>
        {cityVal}
        {cityVal && stateVal ? ' , ' : ''}
        {stateVal}
      </Text>
    )
  }

  // ---- Per-section entry renderers (mirror every block component) ----------
  const renderEducationEntry = (item, index) => {
    if (!SECTION_HAS_CONTENT.education(item)) return null
    const org = str(item.organisation)
    const degree = str(item.degree)
    const board = str(item.studyboard)
    const range = formatRange(item.startDate, item.endDate)
    const cgpa = str(item.cgpa)
    return (
      <View key={`edu${index}`} style={entryStyle}>
        <View style={rowStyle}>
          <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
            {org ? <Text style={boldStyle}>• {org}</Text> : null}
            {degree || board ? <Text style={italicStyle}>{[degree, board].filter(Boolean).join(' ')}</Text> : null}
          </View>
          <View style={rightColumnStyle}>
            {range ? <Text style={italicStyle}>{range}</Text> : null}
            {cgpa ? <Text style={bodyStyle}>CGPA: {cgpa}</Text> : null}
          </View>
        </View>
      </View>
    )
  }

  const renderExperienceEntry = (item, index) => {
    if (!SECTION_HAS_CONTENT.experience(item)) return null
    const employer = str(item.employer)
    const jobtitle = str(item.jobtitle)
    const range = formatRange(item.startDate, item.endDate)
    return (
      <View key={`exp${index}`} style={entryStyle}>
        <View style={rowStyle}>
          <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
            {employer ? <Text style={boldStyle}>• {employer}</Text> : null}
            {jobtitle ? <Text style={italicStyle}>{jobtitle}</Text> : null}
          </View>
          <View style={rightColumnStyle}>
            {range ? <Text style={italicStyle}>{range}</Text> : null}
            {renderAddress(item.jobcity, item.jobstate)}
          </View>
        </View>
        {renderDesc(item.jobdescription)}
      </View>
    )
  }
  const renderProjectEntry = (item, index) => {
    if (!SECTION_HAS_CONTENT.projects(item)) return null
    const title = str(item.projecttitle)
    const skills = Array.isArray(item.skillstack) ? item.skillstack.filter((skill) => str(skill)) : []
    const range = formatRange(item.startDate, item.endDate)
    const proof = normalizeUrl(item.proofUrl)
    return (
      <View key={`proj${index}`} style={entryStyle}>
        <View style={rowStyle}>
          <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
            {title ? <Text style={boldStyle}>• {title}</Text> : null}
            {skills.length > 0 ? (
              <Text style={{ ...italicStyle, fontFamily: fonts.bold }}>{skills.join(', ')}</Text>
            ) : null}
          </View>
          <View style={rightColumnStyle}>{range ? <Text style={italicStyle}>{range}</Text> : null}</View>
        </View>
        {renderDesc(item.projectdescription)}
        {proof ? (
          <Link src={proof}>
            <Text style={{ fontFamily: fonts.body, fontSize: 8.5, color: fonts.bodyColor, marginTop: 1 }}>{proof}</Text>
          </Link>
        ) : null}
      </View>
    )
  }

  const renderSkillsEntry = (item, index) => {
    if (!SECTION_HAS_CONTENT.technicalskills(item)) return null
    const category = str(item.category)
    const skills = Array.isArray(item.skillList) ? item.skillList.filter((skill) => str(skill)) : []
    return (
      <Text key={`sk${index}`} style={{ ...bodyStyle, marginBottom: 3 }}>
        {category ? <Text style={boldStyle}>{category}: </Text> : null}
        {skills.join(', ')}
      </Text>
    )
  }

  const renderPorEntry = (item, index) => {
    if (!SECTION_HAS_CONTENT.responsibilities(item)) return null
    const position = str(item.position)
    const organisation = str(item.organisation)
    const range = formatRange(item.startDate, item.endDate)
    return (
      <View key={`por${index}`} style={entryStyle}>
        <View style={rowStyle}>
          <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
            {position ? <Text style={boldStyle}>• {position}</Text> : null}
            {organisation ? <Text style={italicStyle}>{organisation}</Text> : null}
          </View>
          <View style={rightColumnStyle}>{range ? <Text style={italicStyle}>{range}</Text> : null}</View>
        </View>
        {renderDesc(item.posdescription)}
      </View>
    )
  }

  const renderAchievementEntry = (item, index) => {
    if (!SECTION_HAS_CONTENT.achievements(item)) return null
    const achtitle = str(item.achtitle)
    const achdesc = str(item.achdesc)
    return (
      <Text key={`ach${index}`} style={{ ...bodyStyle, marginBottom: 3 }}>
        {achtitle ? <Text style={boldStyle}>{achtitle}{achdesc ? ' : ' : ''}</Text> : null}
        {achdesc ? ` ${achdesc}` : ''}
      </Text>
    )
  }

  const SECTION_RENDERERS = {
    education: renderEducationEntry,
    experience: renderExperienceEntry,
    projects: renderProjectEntry,
    technicalskills: renderSkillsEntry,
    responsibilities: renderPorEntry,
    achievements: renderAchievementEntry,
  }

  const resumeTitle = fullName ? `${fullName} — Resume` : 'Resume'

  return (
    <Document
      title={resumeTitle}
      author={fullName || 'VyaparDock User'}
      subject='Resume — vector text export'
      creator='VyaparDock'
      producer='VyaparDock (@react-pdf/renderer)'
    >
      <Page
        size='A4'
        style={{
          paddingTop: tpl === 'classic' ? 44 : 40,
          paddingBottom: 44,
          paddingHorizontal: tpl === 'classic' ? 46 : 42,
          fontFamily: fonts.body,
          fontSize: 10,
          color: fonts.bodyColor,
          lineHeight: 1.45,
        }}
      >
        {header}
        {order.map((sectionKey) => {
          const list = data[SECTION_DATA_KEYS[sectionKey]]
          // Empty section → skipped cleanly (the preview's hasContent rule);
          // @react-pdf auto-wraps overflowing content onto Page 2+ without
          // clipping (every entry is a normal flowing View/Text).
          if (
            !Array.isArray(list) ||
            !list.some((item) => item && typeof item === 'object' && SECTION_HAS_CONTENT[sectionKey](item))
          ) {
            return null
          }
          const renderEntry = SECTION_RENDERERS[sectionKey]
          return (
            <View key={sectionKey} style={{ marginBottom: 4 }}>
              {renderSectionTitle(SECTION_TITLES[sectionKey])}
              {list.map((item, index) => renderEntry(item && typeof item === 'object' ? item : {}, index))}
            </View>
          )
        })}
      </Page>
    </Document>
  )
}

export default ResumePdfDocument