// Subphase 2B developer tooling — dummy profile seeder for /vault.
//
// buildDummyVaultPayload() returns the EXACT baseline dataset mapped onto the
// master_vault schema (the create_resume JSON shape): every entry carries a
// FRESH vault_id UUID and all skill lists/skillstacks are pushed through the
// frontend canonical pipeline (sanitizeSkillTagList → capitalizeTag with the
// shared canonicalTags.json dictionary), so "PostGreSQL" → "PostgreSQL",
// "PowerBI" → "Power BI" and compound strings split into valid ≤25-char tags.
//
// Trigger paths (wired in VaultPage.jsx):
//   1. window.seedVaultDummyData() in DevTools while /vault is mounted.
//   2. localStorage.setItem('vyapardock_vault_seed', '1') + reload — the flag
//      is consumed immediately on mount.
// Both persist through updateVault → PUT /api/vault (MongoDB). The seeded
// profile scores 83% completion → the Naukri-style ring turns green.

// Explicit .js extension — matches the aiDraftUtils.js convention and keeps
// the module importable by raw Node ESM probes (Vite resolves both forms).
import { sanitizeSkillTagList } from '../Create_Resume/utils/tagUtils.js'

// One-shot localStorage trigger key (consumed immediately on /vault mount).
export const VAULT_SEED_STORAGE_FLAG = 'vyapardock_vault_seed'

// Fresh UUID v4 per entry per build — crypto.randomUUID when available,
// otherwise a manual v4 template (backend _ensure_vault_id validates the form).
const makeVaultId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

// --- Exact baseline dataset --------------------------------------------------
// Personal details: the task-specified values (altphone intentionally empty —
// 12/13 filled still scores the green band).
const PERSONAL_DETAILS = {
  firstname: 'Anshuman',
  lastname: 'Sahu',
  currRole: 'B.Tech, Chemical Engineering',
  currOrg: 'NIT Warangal',
  phone: '+91-8260878904',
  altphone: '',
  email: 'odysseusnitw753@gmail.com',
  github: 'https://github.com/anshumansahu-stack',
  linkedin: 'https://www.linkedin.com/in/anshuman-sahu-a9799b2b4/',
  city: 'Jeypore',
  state: 'Odisha',
  country: 'India',
  postalcode: '764001',
}

// Education: 2 entries (so QuickCraft multi-bubble testing works).
const EDUCATION = [
  {
    organisation: 'National Institute of Technology, Warangal',
    degree: 'B.Tech, Chemical Engineering',
    studyboard: 'NITW',
    startDate: '2023-08-01',
    endDate: 'Present',
    isCurrent: true,
    cgpa: '8.4',
    edudescription: '',
  },
  {
    organisation: "St. Xavier's High School",
    degree: '10th',
    studyboard: 'CBSE',
    startDate: '2025-02-12',
    endDate: 'Present',
    isCurrent: true,
    cgpa: '10',
    edudescription: '',
  },
]

// Professional experience: 2 entries (exact bullet text, "– " separated).
const EXPERIENCES = [
  {
    jobtitle: 'Operations Intern',
    employer: 'National Aluminium Company Limited (NALCO)',
    jobcity: 'Damanjodi',
    jobstate: 'Odisha',
    startDate: '2025-04-12',
    endDate: '2025-05-12',
    isCurrent: false,
    jobdescription:
      '– Assisted in analysing operational data to identify trends and inefficiencies\n– Supported data collection and validation to ensure accuracy in operational reporting\n– Collaborated with operations team to map and document processes and identify areas for automation and improvement.',
  },
  {
    jobtitle: 'Data Analytics Intern',
    employer: 'VyaparDock Labs',
    jobcity: 'Warangal',
    jobstate: 'Telangana',
    startDate: '2025-06-01',
    endDate: '2025-07-31',
    isCurrent: false,
    jobdescription:
      '– Built automated SQL and Python ETL scripts for product telemetry\n– Designed interactive KPI dashboards for stakeholder reporting.',
  },
]

// Projects: the 3 task-specified titles with their exact resume descriptions
// and tool lists. The resume carries NO project dates, so the entries below
// use plausible placeholder timelines (consistent with the B.Tech 2023→present
// window). Both date shapes are strictly schema-compatible:
//   • startDate/endDate = "YYYY-MM-DD" — the builder's DateEntry renders a
//     native <input type="date"> (only YYYY-MM-DD values render; bare "YYYY-MM"
//     shows empty/invalid) and step6 canonicalizes to YYYY-MM-DD; the vault
//     editor's text inputs display the same strings verbatim.
//   • ongoing entries use isCurrent: true + endDate: "Present" — exactly what
//     the builder's Projects.jsx forces when the isCurrent checkbox is on.
const PROJECTS = [
  {
    projecttitle: 'Business Case Study-"Customer Shopping Behaviour Analysis"',
    startDate: '2024-06-10',
    endDate: '2024-08-24',
    isCurrent: false,
    projectdescription:
      '– Analyzed 3,900 customer transactions using Python, PostgreSQL, and Power BI.\n– Designed SQL queries to evaluate customer segmentation, subscription trends, product performance, revenue distribution, and discount effectiveness, then visualized findings through an interactive Power BI dashboard with business recommendations.',
    skillstack: ['Python', 'PostgreSQL', 'Power BI'],
  },
  {
    projecttitle: 'Netflix Content Analysis using Python (EDA)',
    startDate: '2024-09-15',
    endDate: '2024-11-30',
    isCurrent: false,
    projectdescription:
      '– Performed EDA on the Netflix dataset using Python to uncover content trends and viewing insights.\n– Cleaned and analyzed the Netflix dataset to identify content distribution, release year trends, movie duration patterns, content ratings, and top contributing countries through visualizations.',
    skillstack: ['Python', 'Pandas', 'NumPy', 'Matplotlib', 'Jupyter Notebook'],
  },
  {
    projecttitle: 'Movie Recommendation System',
    startDate: '2025-01-06',
    endDate: 'Present',
    isCurrent: true,
    projectdescription:
      '– Developed a movie recommendation model using text feature engineering and cosine similarity.\n– Engineered text features using CountVectorizer and built a content-based recommendation model using cosine similarity for personalized movie suggestions.',
    skillstack: ['Python', 'Pandas', 'Scikit-learn', 'NLP', 'Streamlit'],
  },
]

// Technical skills: the 3 task-specified categories with the resume's exact
// skill items. Compound/parenthesised strings are left RAW on purpose — the
// canonical sanitizer splits them ("Python(Numpy,Pandas,…)" → Python, NumPy,
// Pandas, …) and applies dictionary casing ("PowerBI" → "Power BI",
// "PostGreSQL" → "PostgreSQL"). "My SQL" is pre-normalised to "MySQL" because
// the canonical dictionary carries "mysql" but not "my sql".
const TECHNICAL_SKILLS = [
  {
    category: 'Language',
    skillList: ['SQL', 'Python(Numpy,Pandas,Seaborn,Matplotlib,Scikit-Learn)', 'R'],
  },
  {
    category: 'Developer Tools',
    skillList: ['MS Excel', 'MS Word', 'Power BI', 'MySQL', 'PostgreSQL', 'Git', 'GitHub'],
  },
  {
    category: 'Business Skills',
    skillList: [
      'Analytical Thinking',
      'Data-Driven Decision Making',
      'Team Collaboration',
      'Attention to Detail',
      'Stakeholder Communication',
    ],
  },
]

// Positions of responsibility: the 2 task-specified roles with their exact
// resume bullet text (dates from the resume's month ranges).
const RESPONSIBILITIES = [
  {
    position: 'Student Coordinator, NSS',
    organisation: 'National Institute of Technology, Warangal',
    startDate: '2024-09-01',
    endDate: '2025-04-30',
    isCurrent: false,
    posdescription:
      '– Led a team of 50+ volunteers, coordinating events and stakeholder communication to ensure seamless execution of activities.',
  },
  {
    position: 'Student Coordinator, Spring Spree',
    organisation: 'National Institute of Technology, Warangal',
    startDate: '2025-02-01',
    endDate: '2025-03-31',
    isCurrent: false,
    posdescription:
      "– Managed end-to-end event operations, collaborated with Public Relations and Content teams, and contributed to the successful execution of one of NIT Warangal's largest cultural festivals.",
  },
]

// Achievements & certifications: the 2 task-specified titles with the exact
// resume descriptions.
const ACHIEVEMENTS = [
  {
    achtitle: 'CBSE Merit Certificate',
    achdesc: 'Top 0.1% nationwide in Physics and Chemistry.',
  },
  {
    achtitle: 'Certificate of Appreciation, SpringSpree 2025',
    achdesc: 'Received from the Director, NIT Warangal, for contributions to SpringSpree 2025 and Technozion 2024.',
  },
]

// --- Builder ------------------------------------------------------------------
// Maps the baseline onto the PUT /api/vault payload: fresh vault_id UUIDs on
// every entry + canonical skill sanitization (skillstack capped at 5 tags,
// exactly like the editor's save path).
export const buildDummyVaultPayload = () => ({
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