// Purification — Anshuman's consolidated master-profile loader for /vault.
//
// buildAnshumanVaultPayload() compiles the complete, DEDUPLICATED profile from
// the two uploaded CVs (VyaparDock_Backend/pipeline/testcv/Resume Anshuman
// updated.pdf + the GenAI/Briefly CV) into the exact canonical master_vault /
// create_resume JSON schema — byte-for-byte the payload asserted by
// VyaparDock_Backend/pipeline/test.py Step 20 (_anshuman_vault_payload).
//
// Trigger path (wired in VaultPage.jsx): `window.addAnshumanData()` in
// DevTools while /vault is mounted. It persists through updateVault →
// PUT /api/vault (MongoDB), so the backend canonicalizes everything and
// auto-extracts the hidden per-entry skillBags cleanly.
//
// Cross-app contract notes:
//   • The strict 14-key personalDetails schema has NO roll-number / portfolio
//     keys — the Roll No. (23CHB0B05) is preserved in the NITW education
//     entry's canonical `edudescription` field instead of being dropped.
//     Phase 1 email split — the PRIMARY mail (alfahunt61@gmail.com) rides the
//     single `email` key while the NITW student mail moved to the new optional
//     `organisationalEmail` key, so EACH field is one strict-regex-clean
//     address (the old comma-separated pair failed the live form validation).
//     The GitHub / LinkedIn URLs are the real hyperlink targets extracted from
//     the CV's PDF link annotations.
//   • Phase 1 dates — every startDate/endDate is now STRICT ISO YYYY-MM-DD:
//     year/month-precision CV facts use the house normalization convention
//     ("2023" → "2023-01-01", "2025-05" → "2025-05-01"; byte-identical to the
//     backend step6 _normalize_date rules), the two missing school START years
//     are inferred from the stated completion years (Class XII: 2021 → 2022,
//     Class X: 2019 → 2020 — Indian two-year senior-secondary ladder), and the
//     CV-silent project timelines carry documented deterministic demo-seed
//     dates so the builder's <input type="date"> inputs hydrate desync-free
//     and EVERY field passes live form regex validation with zero errors.
//     "Present" binds to isCurrent: true (the v1 invariant).
//   • Every skill tag (technicalSkills[].skillList and projects[].skillstack)
//     rides sanitizeSkillTagList (tagUtils.js — the byte-identical sibling of
//     the backend canonicalTags.json pipeline): <= 25 chars, canonical
//     casing, case-insensitive dedupe. "Data-Driven Decision Making" (27
//     chars) is compressed on whitespace by the canonical rules;
//     "Stakeholder Communication" is exactly 25 chars and survives intact.
//   • Projects carry the Subphase 2C extensions (projectType technical,
//     proofUrl, sourceNotes). The live-demo / repo URLs were not present in
//     the CVs, so proofUrl stays "" (never fabricated) and the demo status
//     lives in sourceNotes.
//   • achtitle/achdesc stay inside the builder's TextEntry charset
//     (letters/digits/space/.,'&/()-) — the CBSE "%" is spelled "percent"
//     and the Coursera-style "SQL:" colon becomes "SQL -".

import { sanitizeSkillTagList } from '../Create_Resume/utils/tagUtils.js'
import { makeVaultId } from './vaultDummySeed.js'

// Personal details — the strict 14-key create_resume schema. Keys with no
// Anshuman fact behind them (altphone, city, state, country, postalcode)
// stay empty: the vault never fabricates data the CVs don't carry. The 43-char
// currOrg fits the Phase 1 60-char organisation cap (the old 40-char cap
// rejected it).
const PERSONAL_DETAILS = {
  firstname: 'Anshuman',
  lastname: 'Parida',
  currRole: 'Bachelor of Technology in Chemical Engineering',
  currOrg: 'National Institute of Technology, Warangal',
  phone: '+91-9078678052',
  altphone: '',
  email: 'alfahunt61@gmail.com',
  organisationalEmail: 'ap23chb0b05@student.nitw.ac.in',
  github: 'https://github.com/Anshuman1606',
  linkedin: 'https://www.linkedin.com/in/anshuman-parida-184814275/',
  city: '',
  state: '',
  country: '',
  postalcode: '',
}

// Education — 3 entries (NITW ongoing + both DAV/CBSE school years). The
// Roll No. rides the NITW entry's canonical edudescription field. Phase 1 —
// strict ISO dates: "2023" → "2023-01-01" (house convention); the missing
// school START years are inferred from the completion years (Class XII 2021→
// 2022, Class X 2019→2020) so no entry trips the mandatory-date rule.
const EDUCATION = [
  {
    organisation: 'National Institute of Technology Warangal',
    degree: 'B.Tech in Chemical Engineering',
    studyboard: 'NITW',
    startDate: '2023-01-01',
    endDate: 'Present',
    isCurrent: true,
    cgpa: '6.15',
    edudescription: 'Roll No.: 23CHB0B05',
  },
  {
    organisation: 'DAV Public School CDA Sector-6',
    degree: 'Senior Secondary (Class XII)',
    studyboard: 'CBSE, Odisha',
    startDate: '2021-01-01',
    endDate: '2022-01-01',
    isCurrent: false,
    cgpa: '10',
    edudescription: '',
  },
  {
    organisation: 'DAV Public School CDA Sector-6',
    degree: 'Secondary (Class X)',
    studyboard: 'CBSE, Odisha',
    startDate: '2019-01-01',
    endDate: '2020-01-01',
    isCurrent: false,
    cgpa: '10',
    edudescription: '',
  },
]

// Professional experience — the single NALCO operations internship
// (Phase 1 — month-precision dates normalized to the -01 ISO convention).
const EXPERIENCES = [
  {
    jobtitle: 'Operations Intern',
    employer: 'National Aluminium Company Limited (NALCO)',
    jobcity: 'Damanjodi',
    jobstate: 'Odisha',
    startDate: '2025-05-01',
    endDate: '2025-06-01',
    isCurrent: false,
    jobdescription:
      '– Assisted in analysing operational data to identify trends and inefficiencies.\n' +
      '– Supported data collection and validation to ensure accuracy in operational reporting.\n' +
      '– Collaborated with the operations team to map and document processes and identify areas for automation and improvement.',
  },
]
// Projects — 6 DEDUPLICATED entries across both CVs. Skillstacks carry the
// full canonical list; the builder below caps each at 5 tags (the Briefly
// entry intentionally lists 6 so the canonical 5-tag cap is exercised —
// Whisper survives, Mistral API is dropped by the cap, exactly like the
// backend Step 20 assertion). Phase 1 — the CVs carry NO project timelines,
// so each entry ships documented deterministic demo-seed ISO dates (spread
// across 2024-2025, all past, end > start) — the builder's Projects step
// makes BOTH dates mandatory, so blanks would block finalization.
const PROJECTS = [
  {
    projecttitle: 'Briefly - GenAI Meeting and Video Assistant',
    startDate: '2025-06-01',
    endDate: '2025-09-30',
    isCurrent: false,
    projectdescription:
      '– Built a GenAI meeting and video assistant with RAG Q&A backed by verified source citations.\n' +
      '– Implemented schema checks, DB migrations and job retries with SQLAlchemy and Alembic.\n' +
      '– Added RBAC, password hashing and 78 automated tests; deployed on Streamlit Cloud.',
    skillstack: ['Python', 'PostgreSQL', 'Streamlit', 'SQLAlchemy', 'Whisper', 'Mistral API'],
    projectType: 'technical',
    proofUrl: '',
    sourceNotes: 'Live demo deployed on Streamlit Cloud.',
  },
  {
    projecttitle: 'Customer Shopping Behaviour Analysis',
    startDate: '2024-11-01',
    endDate: '2025-01-31',
    isCurrent: false,
    projectdescription:
      '– Analyzed 3,900 customer transactions using Python, PostgreSQL and Power BI.\n' +
      '– Designed SQL queries for customer segmentation, subscription trends, product performance, revenue distribution and discount effectiveness.\n' +
      '– Visualized findings through an interactive Power BI dashboard with business recommendations.',
    skillstack: ['Python', 'PostgreSQL', 'Power BI'],
    projectType: 'technical',
    proofUrl: '',
    sourceNotes: 'GitHub repo business case study.',
  },
  {
    projecttitle: 'Spotify Listening Behavior Analysis',
    startDate: '2025-02-01',
    endDate: '2025-04-30',
    isCurrent: false,
    projectdescription:
      '– Built a Power BI dashboard to analyze Spotify listening trends.\n' +
      '– Created interactive dashboards using KPIs, heat maps and trend analysis to visualize album, artist and track performance.',
    skillstack: ['Power BI', 'DAX', 'Power Query', 'Excel'],
    projectType: 'technical',
    proofUrl: '',
    sourceNotes: '',
  },
  {
    projecttitle: 'Netflix Content Analysis using Python (EDA)',
    startDate: '2024-08-01',
    endDate: '2024-10-31',
    isCurrent: false,
    projectdescription:
      '– Performed EDA on the Netflix dataset using Python to uncover content trends and viewing insights.\n' +
      '– Cleaned and analyzed the dataset to identify content distribution, release year trends, movie duration patterns, content ratings and top contributing countries through visualizations.',
    skillstack: ['Python', 'Pandas', 'NumPy', 'Matplotlib', 'Jupyter Notebook'],
    projectType: 'technical',
    proofUrl: '',
    sourceNotes: '',
  },
  {
    projecttitle: 'Movie Recommendation System',
    startDate: '2025-03-01',
    endDate: '2025-05-31',
    isCurrent: false,
    projectdescription:
      '– Developed a movie recommendation model using text feature engineering and cosine similarity.\n' +
      '– Engineered text features using CountVectorizer and built a content-based recommendation model for personalized movie suggestions.\n' +
      '– Deployed as a live Streamlit demo.',
    skillstack: ['Python', 'Pandas', 'Scikit-learn', 'NLP', 'Streamlit'],
    projectType: 'technical',
    proofUrl: '',
    sourceNotes: 'Live demo.',
  },
  {
    projecttitle: 'Laptop Price Prediction',
    startDate: '2024-06-01',
    endDate: '2024-08-31',
    isCurrent: false,
    projectdescription:
      '– Built a machine learning regression model to predict laptop prices from hardware specifications.\n' +
      '– Engineered features such as PPI and storage configuration and trained a Random Forest Regressor.\n' +
      '– Deployed the model with Streamlit.',
    skillstack: ['Python', 'Pandas', 'Scikit-learn', 'Streamlit'],
    projectType: 'technical',
    proofUrl: '',
    sourceNotes: '',
  },
]

// Technical skills — 5 cleanly categorized, canonicalized groups. "RAG" is
// the canonical short form (the 25-char tag limit + charset regex cannot
// carry "Retrieval-Augmented Generation (RAG)").
const TECHNICAL_SKILLS = [
  {
    category: 'Languages & Libraries',
    skillList: ['Python', 'SQL', 'R', 'Pandas', 'NumPy', 'Scikit-Learn', 'Matplotlib', 'Seaborn'],
  },
  {
    category: 'Data & Analytics',
    skillList: ['PostgreSQL', 'MySQL', 'Power BI', 'MS Excel', 'MS Word', 'SQLAlchemy', 'Alembic', 'DAX', 'Power Query'],
  },
  {
    category: 'GenAI & ML',
    skillList: ['RAG', 'NLP', 'Whisper', 'Mistral API', 'Machine Learning', 'Recommendation Systems'],
  },
  {
    category: 'Development Tools',
    skillList: ['Streamlit', 'Git', 'GitHub', 'GitHub Actions', 'Streamlit Cloud', 'Jupyter Notebook'],
  },
  {
    category: 'Business / Foundational',
    skillList: ['Big Data', 'Spark', 'ETL', 'Statistics', 'Analytical Thinking',
      'Data-Driven Decision Making', 'Stakeholder Communication'],
  },
]
// Positions of responsibility — the 3 student-coordinator roles (Phase 1 —
// month-precision dates normalized to the -01 ISO convention; both dates are
// mandatory per the strict POR contract).
const RESPONSIBILITIES = [
  {
    position: 'Student Coordinator, NSS',
    organisation: 'National Service Scheme (NSS), NIT Warangal',
    startDate: '2024-09-01',
    endDate: '2025-04-01',
    isCurrent: false,
    posdescription:
      '– Led a team of 50+ volunteers, coordinating events and stakeholder communication for the annual NSS drive.',
  },
  {
    position: 'Student Coordinator, Spring Spree',
    organisation: 'Spring Spree (Cultural Fest), NIT Warangal',
    startDate: '2025-02-01',
    endDate: '2025-03-01',
    isCurrent: false,
    posdescription:
      '– Managed end-to-end event operations with the PR and Content teams at NIT Warangal.',
  },
  {
    position: 'Student Coordinator, Technozion',
    organisation: 'Technozion (Technical Fest), NIT Warangal',
    startDate: '2024-11-01',
    endDate: '2024-12-01',
    isCurrent: false,
    posdescription:
      '– Managed technical event operations, hospitality and content support for keynote sessions.',
  },
]

// Achievements & certifications — 8 MERGED entries from both CVs. Titles and
// descriptions stay inside the builder's TextEntry charset (no %, : ; — the
// CBSE percentile is spelled "percent", the IBM SQL course colon becomes a
// dash) so QuickCraft-handoff drafts never trip /edit_resume validation.
const ACHIEVEMENTS = [
  {
    achtitle: 'HackerRank SQL Gold Badge',
    achdesc: 'Completed all 58 SQL challenges across Basic, Intermediate, and Advanced levels.',
  },
  {
    achtitle: 'CBSE Merit Certificate',
    achdesc: 'Ranked in the top 0.1 percent nationwide in Physics and Chemistry.',
  },
  {
    achtitle: "Director's Certificate of Appreciation",
    achdesc:
      'Recognized by the Director, NIT Warangal, for contributions to Spring Spree 2025 and Technozion 2024.',
  },
  {
    achtitle: 'Data Analysis and Visualization with Power BI',
    achdesc: 'Certification from Microsoft, August 2025.',
  },
  {
    achtitle: 'Introduction to R Programming for Data Science',
    achdesc: 'Certification from IBM, July 2025.',
  },
  {
    achtitle: 'SQL - A Practical Introduction for Querying Databases',
    achdesc: 'Certification from IBM, July 2025.',
  },
  {
    achtitle: 'Google Data Analytics',
    achdesc: 'Professional Certificate from Google, February 2025.',
  },
  {
    achtitle: 'Career Essentials in Data Analysis',
    achdesc: 'Certification from Microsoft and LinkedIn, November 2024.',
  },
]

// --- Builder ------------------------------------------------------------------
// Maps the consolidated profile onto the PUT /api/vault payload: fresh UUID v4
// vault_id on every entry + canonical skill sanitization (skillstack capped at
// 5 tags exactly like the editor's save path; skillList uncapped like
// TagInputNoLimit). personalDetails spreads all 14 keys verbatim (Phase 1 —
// including the organisationalEmail split).
export const buildAnshumanVaultPayload = () => ({
  personalDetails: { ...PERSONAL_DETAILS },
  education: EDUCATION.map((item) => ({ ...item, vault_id: makeVaultId() })),
  experiences: EXPERIENCES.map((item) => ({ ...item, vault_id: makeVaultId() })),
  projects: PROJECTS.map((item) => ({
    ...item,
    skillstack: sanitizeSkillTagList(item.skillstack, { maxTags: 5 }),
    vault_id: makeVaultId(),
  })),
  technicalSkills: TECHNICAL_SKILLS.map((item) => ({
    category: item.category,
    skillList: sanitizeSkillTagList(item.skillList),
    vault_id: makeVaultId(),
  })),
  responsibilities: RESPONSIBILITIES.map((item) => ({ ...item, vault_id: makeVaultId() })),
  achievements: ACHIEVEMENTS.map((item) => ({ ...item, vault_id: makeVaultId() })),
})