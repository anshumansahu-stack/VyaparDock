// Subphase 2B developer tooling — dummy profile seeder for /vault, expanded
// into the FINAL v2 end-to-end STRESS-TEST baseline.
//
// Purification rename — the console helper that fires this seeder is now
// `window.stressDataTest()` (the old `window.seedVaultDummyData()` name is
// kept as a temporary deprecated alias in VaultPage.jsx). The REAL profile
// loader lives in ./vaultAnshumanLoader.js (`window.addAnshumanData()`).
//
// buildDummyVaultPayload() returns the 7-section master_vault dataset:
//   • Personal Details — ALL 14 canonical keys populated (14/14 — Phase 1
//     added the optional organisationalEmail),
//   • 10 rich, distinct entries per repeatable section (60 entries total),
//     every entry carrying a FRESH UUID v4 vault_id,
// each shaped to the exact create_resume/vault item schema so the same seed
// stress-tests /vault, /quick_craft, /edit_resume and /karman_o_meter.
//
// Trigger paths (wired in VaultPage.jsx):
//   1. window.stressDataTest() in DevTools while /vault is mounted (the old
//      window.seedVaultDummyData() name still works as a temporary alias).
//   2. localStorage.setItem('vyapardock_vault_seed', '1') + reload — the flag
//      is consumed immediately on mount.
// Both persist through updateVault → PUT /api/vault (MongoDB). Under the
// FINAL v2 completion model (14/14 personal keys + >= 1 valid entry per
// section) the seeded stress profile scores exactly 100% → the Naukri-style
// ring flips green immediately.
//
// Cross-app contract notes:
//   • Dates are YYYY-MM-DD (the builder's DateEntry native <input type="date">
//     renders ONLY this shape; bare YYYY-MM shows empty/invalid) or the
//     literal "Present" bound to isCurrent: true (the v1 invariant).
//   • Every skill tag (technicalSkills[].skillList and projects[].skillstack)
//     is pushed through sanitizeSkillTagList (tagUtils.js — the byte-identical
//     sibling of the backend canonicalTags.json pipeline): <= 25 chars,
//     canonical casing (MySQL, PostgreSQL, Power BI, FastAPI, Node.js,
//     Next.js, Vue.js, C++, C#, .NET, Scikit-learn, Tailwind CSS …) and
//     case-insensitive dedupe — nothing is ever truncated or split.
//   • Projects carry the Subphase 2C extensions (projectType technical /
//     non_technical, proofUrl, sourceNotes). The vault schema has NO
//     liveLink/repoLink keys (vault_store drops unknown keys on save), so
//     repo links (technical) and live/demo links (non-technical) are
//     expressed through the canonical proofUrl field.
//   • achtitle/achdesc stay inside the builder's TextEntry charset
//     (letters/digits/space/.,'&/()-) so QuickCraft-handoff drafts never
//     trip /edit_resume field validation.

// Explicit .js extension — matches the aiDraftUtils.js convention and keeps
// the module importable by raw Node ESM probes (Vite resolves both forms).
import { sanitizeSkillTagList } from '../Create_Resume/utils/tagUtils.js'

// One-shot localStorage trigger key (consumed immediately on /vault mount).
export const VAULT_SEED_STORAGE_FLAG = 'vyapardock_vault_seed'

// Fresh UUID v4 per entry per build — crypto.randomUUID when available,
// otherwise a manual v4 template (backend _ensure_vault_id validates the form).
// Exported so vaultAnshumanLoader.js reuses the exact same id minting rule.
export const makeVaultId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

// --- Exact baseline dataset --------------------------------------------------
// Personal details: ALL 14 canonical keys populated (the FINAL v2 stress
// baseline fills altphone too — Phase 1 adds the optional organisationalEmail,
// a reserved-domain test address; 14/14 earns the full 25-point personal
// weight under the completion model). Every email is ONE strict-regex-clean
// address (the seeded profile passes the live form validation with zero
// errors), and every date is strict ISO YYYY-MM-DD (or "Present").
const PERSONAL_DETAILS = {
  firstname: 'Anshuman',
  lastname: 'Sahu',
  currRole: 'B.Tech, Chemical Engineering',
  currOrg: 'NIT Warangal',
  phone: '+91-8260878904',
  altphone: '+91-7539012267',
  // Milestone 7 hygiene — obviously-fictional placeholder emails (the seed's
  // former values were the maintainer's real personal addresses; any
  // regex-valid string works for the stress-test seeder).
  email: 'demo.stress.tester@example.com',
  organisationalEmail: 'demo.stress.tester@demo.example.com',
  github: 'https://github.com/anshumansahu-stack',
  linkedin: 'https://www.linkedin.com/in/anshuman-sahu-a9799b2b4/',
  city: 'Jeypore',
  state: 'Odisha',
  country: 'India',
  postalcode: '764001',
}

// Education: 10 distinct entries — degree, institution, board, dates and CGPA
// all distinct. CGPA stays inside the builder's 0.00-10.00 pattern; degree +
// studyboard avoid "&" and "/" (the builder's degree/studyboard charsets);
// ongoing entries bind isCurrent: true to endDate: "Present". The canonical
// `edudescription` key is kept as "" (the /vault editor no longer renders it,
// but the backend vault schema + create_resume normalizer still round-trip it).
const EDUCATION = [
  {
    organisation: 'National Institute of Technology Warangal',
    degree: 'B.Tech Chemical Engineering',
    studyboard: 'NITW',
    startDate: '2023-08-01',
    endDate: 'Present',
    isCurrent: true,
    cgpa: '8.4',
    edudescription: '',
  },
  {
    organisation: 'Indian Institute of Technology Madras',
    degree: 'B.Tech Computer Science',
    studyboard: 'IITM',
    startDate: '2022-07-15',
    endDate: '2026-05-30',
    isCurrent: false,
    cgpa: '8.9',
    edudescription: '',
  },
  {
    organisation: 'VIT Vellore',
    degree: 'B.Tech Information Technology',
    studyboard: 'VIT',
    startDate: '2021-08-10',
    endDate: '2025-05-20',
    isCurrent: false,
    cgpa: '8.7',
    edudescription: '',
  },
  {
    organisation: 'National Institute of Technology Trichy',
    degree: 'M.Tech Environmental Engineering',
    studyboard: 'NITT',
    startDate: '2020-07-01',
    endDate: '2022-06-15',
    isCurrent: false,
    cgpa: '8.6',
    edudescription: '',
  },
  {
    organisation: 'Birla Institute of Technology Mesra',
    degree: 'M.Sc. Chemistry',
    studyboard: 'BIT Mesra',
    startDate: '2019-08-05',
    endDate: '2021-05-25',
    isCurrent: false,
    cgpa: '8.2',
    edudescription: '',
  },
  {
    organisation: 'Anna University',
    degree: 'B.E. Chemical Engineering',
    studyboard: 'AU',
    startDate: '2018-08-01',
    endDate: '2022-05-15',
    isCurrent: false,
    cgpa: '7.8',
    edudescription: '',
  },
  {
    organisation: 'Jadavpur University',
    degree: 'M.Sc. Data Science',
    studyboard: 'JU',
    startDate: '2024-07-08',
    endDate: 'Present',
    isCurrent: true,
    cgpa: '8.8',
    edudescription: '',
  },
  {
    organisation: 'Kalinga Institute of Industrial Technology',
    degree: 'B.Tech Mechanical Engineering',
    studyboard: 'KIIT',
    startDate: '2021-08-09',
    endDate: '2025-05-28',
    isCurrent: false,
    cgpa: '7.5',
    edudescription: '',
  },
  {
    organisation: 'University of Hyderabad',
    degree: 'Integrated M.Sc. Applied Mathematics',
    studyboard: 'UoH',
    startDate: '2020-08-03',
    endDate: '2025-06-10',
    isCurrent: false,
    cgpa: '8.1',
    edudescription: '',
  },
  {
    organisation: "St. Xavier's High School",
    degree: '12th',
    studyboard: 'CBSE',
    startDate: '2021-06-01',
    endDate: '2023-03-31',
    isCurrent: false,
    cgpa: '9.2',
    edudescription: '',
  },
]

// Professional experience: 10 distinct roles/companies/locations, each with
// 3 realistic "– " bullets (action verb + metric + architecture detail). The
// descriptions live in the builder's TextAreaEntry (no charset restriction),
// so %, + and / are safe here. Two entries are ongoing (isCurrent ↔ "Present").
const EXPERIENCES = [
  {
    jobtitle: 'Data Analytics Intern',
    employer: 'VyaparDock Labs',
    jobcity: 'Warangal',
    jobstate: 'Telangana',
    startDate: '2025-06-01',
    endDate: '2025-07-31',
    isCurrent: false,
    jobdescription:
      '– Built automated SQL and Python ETL scripts for product telemetry, cutting manual reporting time by 6 hours per week.\n– Designed interactive KPI dashboards in Power BI for 3 stakeholder teams.\n– Validated 50,000+ telemetry records with Pandas checks, catching 12 upstream data defects.',
  },
  {
    jobtitle: 'Operations Intern',
    employer: 'National Aluminium Company Limited',
    jobcity: 'Damanjodi',
    jobstate: 'Odisha',
    startDate: '2025-04-12',
    endDate: '2025-05-12',
    isCurrent: false,
    jobdescription:
      '– Assisted in analysing operational data to identify trends and inefficiencies across 2 production units.\n– Supported data collection and validation to ensure accuracy in operational reporting.\n– Collaborated with the operations team to map and document 5 core processes for automation.',
  },
  {
    jobtitle: 'Software Engineering Intern',
    employer: 'Zoho Corporation',
    jobcity: 'Chennai',
    jobstate: 'Tamil Nadu',
    startDate: '2024-06-03',
    endDate: '2024-08-30',
    isCurrent: false,
    jobdescription:
      '– Developed REST API endpoints in Python and FastAPI serving 1,200 daily requests in staging.\n– Wrote 40+ unit tests with PyTest, raising module coverage from 62 percent to 84 percent.\n– Containerised the service with Docker and documented the deployment runbook for the team.',
  },
  {
    jobtitle: 'Frontend Developer Intern',
    employer: 'Razorpay',
    jobcity: 'Bengaluru',
    jobstate: 'Karnataka',
    startDate: '2024-12-02',
    endDate: '2025-02-28',
    isCurrent: false,
    jobdescription:
      '– Built reusable React component libraries adopted by 2 product squads.\n– Migrated 8 legacy screens to Next.js with 95 percent Lighthouse performance scores.\n– Integrated Razorpay checkout flows and reduced drop-off by 7 percent in A/B tests.',
  },
  {
    jobtitle: 'Research Intern',
    employer: 'Indian Institute of Science',
    jobcity: 'Bengaluru',
    jobstate: 'Karnataka',
    startDate: '2025-01-06',
    endDate: '2025-04-18',
    isCurrent: false,
    jobdescription:
      '– Cleaned and labelled 12,000 microscopy images for a materials-science classifier.\n– Trained a Scikit-learn baseline reaching 0.89 F1 on the validation split.\n– Authored the lab reproducibility checklist adopted across 3 ongoing projects.',
  },
  {
    jobtitle: 'Business Development Analyst Intern',
    employer: 'Flipkart',
    jobcity: 'Bengaluru',
    jobstate: 'Karnataka',
    startDate: '2024-05-06',
    endDate: '2024-07-05',
    isCurrent: false,
    jobdescription:
      '– Analyzed 3,900 seller transactions to segment subscription and non-subscription buyers.\n– Built Power BI dashboards tracking 6 seller health KPIs for the category team.\n– Presented 3 process recommendations adopted in the onboarding workflow.',
  },
  {
    jobtitle: 'Backend Developer Intern',
    employer: 'Swiggy',
    jobcity: 'Bengaluru',
    jobstate: 'Karnataka',
    startDate: '2025-08-01',
    endDate: 'Present',
    isCurrent: true,
    jobdescription:
      '– Implemented order-tracking microservices in Node.js handling 300 requests per minute in load tests.\n– Reduced p95 API latency by 22 percent through Redis caching of hot menu routes.\n– Added contract tests for 4 downstream services using Jest and MSW.',
  },
  {
    jobtitle: 'Data Science Intern',
    employer: 'Fractal',
    jobcity: 'Gurugram',
    jobstate: 'Haryana',
    startDate: '2023-06-12',
    endDate: '2023-08-11',
    isCurrent: false,
    jobdescription:
      '– Built an NLP classifier for 5,000 customer tickets reaching 91 percent accuracy.\n– Engineered 18 text features with CountVectorizer and TF-IDF pipelines.\n– Deployed the model behind a FastAPI endpoint with Docker and GitHub Actions.',
  },
  {
    jobtitle: 'Quality Analyst Intern',
    employer: 'Cognizant',
    jobcity: 'Bhubaneswar',
    jobstate: 'Odisha',
    startDate: '2023-12-04',
    endDate: '2024-02-16',
    isCurrent: false,
    jobdescription:
      '– Executed 150+ regression test cases across 3 release cycles with zero production escapes.\n– Automated 20 smoke tests with Selenium, saving 4 hours per release.\n– Filed 35 defect reports with reproducible steps in Jira.',
  },
  {
    jobtitle: 'Machine Learning Intern',
    employer: 'IBM',
    jobcity: 'Bengaluru',
    jobstate: 'Karnataka',
    startDate: '2026-01-05',
    endDate: 'Present',
    isCurrent: true,
    jobdescription:
      '– Fine-tuned a BERT variant for intent classification on 25,000 labeled utterances.\n– Cut inference latency by 18 percent with ONNX runtime quantization.\n– Shipped an internal Streamlit demo used by 2 teams for model evaluation.',
  },
]

// Projects: 10 distinct entries — 7 technical + 3 non_technical (the Subphase
// 2C projectType split), each with a canonical proofUrl (repo link for
// technical, live/demo/Drive link for non-technical — the vault schema has no
// liveLink/repoLink keys), sourceNotes context for the Garud ingest panel,
// 3-4 "– " bullets and a rich skillstack (sanitized + capped at 5 tags in the
// builder below). Titles stay inside the builder's projecttitle charset.
const PROJECTS = [
  {
    projecttitle: 'Netflix Content Analysis using Python (EDA)',
    startDate: '2024-09-15',
    endDate: '2024-11-30',
    isCurrent: false,
    projectdescription:
      '– Performed EDA on the Netflix titles dataset covering 8,800 movies and 2,300 TV shows.\n– Cleaned 8,800 records with NumPy and Pandas, resolving 14 missing-value patterns.\n– Visualized content distribution and release trends with Matplotlib and Seaborn.\n– Published findings as a Streamlit dashboard with 5 interactive filters.',
    skillstack: ['Python', 'Pandas', 'NumPy', 'Matplotlib', 'Streamlit'],
    projectType: 'technical',
    proofUrl: 'https://github.com/anshumansahu-stack/netflix-eda',
    sourceNotes: 'EDA of the Netflix titles dataset with Python, Pandas and Matplotlib.',
  },
  {
    projecttitle: 'Movie Recommendation System',
    startDate: '2025-01-06',
    endDate: 'Present',
    isCurrent: true,
    projectdescription:
      '– Developed a content-based movie recommendation model using cosine similarity.\n– Engineered text features from credits and overviews with CountVectorizer.\n– Deployed a Streamlit app serving personalized suggestions to 40 beta users.',
    skillstack: ['Python', 'Pandas', 'Scikit-learn', 'NLP', 'Streamlit'],
    projectType: 'technical',
    proofUrl: 'https://movie-recommender-nitw.streamlit.app',
    sourceNotes: 'Content-based recommender with TF-IDF features and a Streamlit deployment.',
  },
  {
    projecttitle: 'Business Case Study - Customer Shopping Behaviour Analysis',
    startDate: '2024-06-10',
    endDate: '2024-08-24',
    isCurrent: false,
    projectdescription:
      '– Analyzed 3,900 customer transactions using Python, PostgreSQL and Power BI.\n– Designed SQL queries for segmentation, subscription trends and revenue distribution.\n– Built an interactive Power BI dashboard with 8 business recommendation cards.',
    skillstack: ['Python', 'PostgreSQL', 'Power BI', 'SQL'],
    projectType: 'technical',
    proofUrl: 'https://drive.google.com/file/d/shopping-behaviour-analysis/view',
    sourceNotes: 'Retail transaction analysis with SQL segmentation and Power BI dashboards.',
  },
  {
    projecttitle: 'VyaparDock Resume Platform',
    startDate: '2025-09-01',
    endDate: 'Present',
    isCurrent: true,
    projectdescription:
      '– Built a FastAPI backend with MongoDB vault storage and Google OAuth sessions.\n– Implemented a React + Vite frontend with the tap-to-drop QuickCraft resume builder.\n– Added Garud AI endpoints with deterministic zero-hallucination guardrails.\n– Shipped 15 pipeline test steps covering sanitizers, endpoints and error mapping.',
    skillstack: ['FastAPI', 'MongoDB', 'React', 'Node.js', 'Docker'],
    projectType: 'technical',
    proofUrl: 'https://vyapar-dock.vercel.app',
    sourceNotes: 'Full-stack resume platform: FastAPI + MongoDB vault + React builder.',
  },
  {
    projecttitle: 'ETL Pipeline for Sales Telemetry',
    startDate: '2025-03-10',
    endDate: '2025-05-22',
    isCurrent: false,
    projectdescription:
      '– Automated daily ETL jobs ingesting 50,000+ sales events into PostgreSQL.\n– Cut pipeline runtime by 35 percent with batched inserts and indexing.\n– Monitored failures with 6 Grafana alerts and a retry queue.',
    skillstack: ['Python', 'PostgreSQL', 'Airflow', 'Docker', 'Redis'],
    projectType: 'technical',
    proofUrl: 'https://github.com/anshumansahu-stack/sales-etl',
    sourceNotes: 'Batch + incremental ETL pipeline with Airflow scheduling and Redis caching.',
  },
  {
    projecttitle: 'Realtime Chat Application',
    startDate: '2024-11-04',
    endDate: '2025-01-15',
    isCurrent: false,
    projectdescription:
      '– Built a realtime chat app with Node.js sockets and Redis pub-sub fan-out.\n– Implemented JWT auth with refresh tokens and role-based rooms.\n– Load tested 1,000 concurrent sockets with Artillery without message loss.',
    skillstack: ['Node.js', 'Redis', 'MongoDB', 'REST API', 'JWT'],
    projectType: 'technical',
    proofUrl: 'https://github.com/anshumansahu-stack/realtime-chat',
    sourceNotes: 'Socket-based realtime chat with Redis pub-sub and JWT room auth.',
  },
  {
    projecttitle: 'Portfolio Performance CLI',
    startDate: '2025-06-02',
    endDate: '2025-07-18',
    isCurrent: false,
    projectdescription:
      '– Built a Python CLI tracking 12 portfolio metrics from CSV statements.\n– Added PyTest coverage of 92 percent across 24 test cases.\n– Published as a packaged wheel installable via pip.',
    skillstack: ['Python', 'PyTest', 'Git', 'GitHub'],
    projectType: 'technical',
    proofUrl: 'https://github.com/anshumansahu-stack/portfolio-cli',
    sourceNotes: 'CLI tool for portfolio metric tracking with full PyTest coverage.',
  },
  {
    projecttitle: 'Spring Spree Cultural Festival',
    startDate: '2025-02-01',
    endDate: '2025-03-31',
    isCurrent: false,
    projectdescription:
      '– Managed end-to-end operations for one of NIT Warangal largest cultural festivals.\n– Coordinated 12 club volunteers and 4 stakeholder teams across 9 event days.\n– Contributed to a 30 percent growth in festival footfall over the previous edition.',
    skillstack: ['MS Excel', 'Canva', 'Google Forms'],
    projectType: 'non_technical',
    proofUrl: 'https://drive.google.com/file/d/spring-spree-report/view',
    sourceNotes: 'Festival operations report and volunteer coordination logs.',
  },
  {
    projecttitle: 'NSS Social Outreach Drive',
    startDate: '2024-09-01',
    endDate: '2025-04-30',
    isCurrent: false,
    projectdescription:
      '– Led 50+ volunteers coordinating 8 digital-literacy sessions for 300+ school students.\n– Organized logistics, sponsorships and stakeholder communication for the drive.\n– Documented outcomes in a 10-page impact report shared with the district office.',
    skillstack: ['MS Word', 'Canva'],
    projectType: 'non_technical',
    proofUrl: 'https://drive.google.com/file/d/nss-outreach-report/view',
    sourceNotes: 'NSS digital-literacy outreach drive impact report.',
  },
  {
    projecttitle: 'Alumni Connect Newsletter',
    startDate: '2025-05-05',
    endDate: 'Present',
    isCurrent: true,
    projectdescription:
      '– Curated and edited a monthly alumni newsletter reaching 1,200 subscribers.\n– Interviewed 15 alumni and scheduled 3 guest webinars with the placement cell.\n– Grew subscriber retention by 18 percent over two semesters.',
    skillstack: ['MS Office', 'Canva'],
    projectType: 'non_technical',
    proofUrl: 'https://drive.google.com/file/d/alumni-newsletter-archive/view',
    sourceNotes: 'Monthly alumni newsletter editorial workflow and subscriber growth.',
  },
]

// Technical skills: the 10 requested categories, each with 6-10 realistic
// tags. Every tag is <= 25 chars, matches the frontend/backend validation
// regex and survives sanitizeSkillTagList idempotently (canonical dictionary
// casing where available — MySQL, Node.js, Next.js, Vue.js, C++, C#, .NET,
// Scikit-learn, Power BI, CI/CD, Tailwind CSS … — first-letter fallback for
// the rest). Category names are free text (the builder clamps them, no
// charset rule), so "&" is safe there but never inside a tag.
const TECHNICAL_SKILLS = [
  {
    category: 'Languages',
    skillList: ['Python', 'SQL', 'JavaScript', 'TypeScript', 'Java', 'C++', 'C#', '.NET', 'R'],
  },
  {
    category: 'Backend & APIs',
    skillList: ['FastAPI', 'Node.js', 'Django', 'Flask', 'Express', 'REST API', 'GraphQL', 'Microservices'],
  },
  {
    category: 'Frontend & UI',
    skillList: ['React', 'Next.js', 'Vue.js', 'Tailwind CSS', 'Redux', 'HTML', 'CSS', 'Vite'],
  },
  {
    category: 'Databases & Caching',
    skillList: ['MySQL', 'PostgreSQL', 'MongoDB', 'Redis', 'SQLite', 'Cassandra', 'Elasticsearch'],
  },
  {
    category: 'Cloud & DevOps',
    skillList: ['AWS', 'Docker', 'Kubernetes', 'Terraform', 'Azure', 'GCP', 'Linux', 'Nginx'],
  },
  {
    category: 'Data Science & ML',
    skillList: ['Pandas', 'NumPy', 'Matplotlib', 'Scikit-learn', 'TensorFlow', 'PyTorch', 'Power BI', 'Jupyter Notebook'],
  },
  {
    category: 'Testing & QA',
    skillList: ['PyTest', 'Jest', 'Selenium', 'Postman', 'Jira', 'Swagger'],
  },
  {
    category: 'System Design & Architecture',
    skillList: ['System Design', 'Scalability', 'API Design', 'Message Queues', 'Database Indexing', 'Load Balancing'],
  },
  {
    category: 'Security & Auth',
    skillList: ['OAuth', 'JWT', 'RBAC', 'OWASP Top 10', 'Penetration Testing', 'Data Encryption'],
  },
  {
    category: 'Developer Tooling',
    skillList: ['Git', 'GitHub', 'Bash', 'VS Code', 'Jenkins', 'CI/CD', 'Confluence'],
  },
]

// Positions of responsibility: 10 distinct leadership titles/organizations
// with dates and substantive 120-200 character, action-verb-led one-liners
// with quantified scope (the builder's TextAreaEntry — free charset). One
// entry is ongoing (isCurrent ↔ "Present").
const RESPONSIBILITIES = [
  {
    position: 'Student Coordinator, NSS',
    organisation: 'National Institute of Technology Warangal',
    startDate: '2024-09-01',
    endDate: '2025-04-30',
    isCurrent: false,
    posdescription:
      '– Led 50+ volunteers coordinating 8 community outreach events, owning logistics and stakeholder communication for the annual NSS drive.',
  },
  {
    position: 'General Secretary, Spring Spree',
    organisation: "Students' Activity Board, NIT Warangal",
    startDate: '2024-10-01',
    endDate: '2025-04-15',
    isCurrent: false,
    posdescription:
      '– Directed a 9-day cultural festival with 40+ artists and 12 club teams, growing footfall 30 percent over the previous edition.',
  },
  {
    position: 'Technical Lead, Technozion Fest',
    organisation: 'Technozion Organizing Committee',
    startDate: '2024-11-01',
    endDate: '2025-03-31',
    isCurrent: false,
    posdescription:
      '– Managed 6 competition verticals and 250+ registrations, coordinating 300+ participants across 14 technical and gaming events.',
  },
  {
    position: 'Core Committee Member, E-Cell NITW',
    organisation: 'Entrepreneurship Cell, NIT Warangal',
    startDate: '2025-02-01',
    endDate: 'Present',
    isCurrent: true,
    posdescription:
      '– Ran 5 startup bootcamps for 400+ students and mentored 12 early-stage teams through the campus ideation-to-MVP pipeline.',
  },
  {
    position: 'Chapter Lead, GDSC Cloud Study Jam',
    organisation: 'Google Developer Groups on Campus',
    startDate: '2024-08-01',
    endDate: '2025-01-31',
    isCurrent: false,
    posdescription:
      '– Facilitated 10 cloud workshops for 250+ GDSC members, earning 400 Google Cloud skill badges and 2 hands-on labs across the chapter.',
  },
  {
    position: 'Sports Captain, Department of Chemical Engineering',
    organisation: 'NIT Warangal Department of Chemical Engineering',
    startDate: '2023-09-01',
    endDate: '2024-08-31',
    isCurrent: false,
    posdescription:
      '– Captained a 22-member department sports team, organizing 6 intra-batch tournaments and 2 inter-hostel leagues across the academic year.',
  },
  {
    position: 'Content Head, Coding Club',
    organisation: 'Coding Club, NIT Warangal',
    startDate: '2024-02-01',
    endDate: '2024-12-31',
    isCurrent: false,
    posdescription:
      '– Curated 24 weekly DSA practice sessions and 3 hands-on bootcamps, lifting club membership 45 percent across two semesters.',
  },
  {
    position: 'Volunteer Head, Literacy Drive',
    organisation: 'Rotaract Club of Warangal',
    startDate: '2025-05-01',
    endDate: '2025-08-31',
    isCurrent: false,
    posdescription:
      '– Organized 12 digital-literacy sessions for 300+ government-school students, coordinating 35 volunteer teachers and 2 district officers.',
  },
  {
    position: 'Placement Outreach Lead',
    organisation: 'Training & Placement Cell, NIT Warangal',
    startDate: '2024-07-01',
    endDate: '2025-06-30',
    isCurrent: false,
    posdescription:
      '– Liaised with 40+ recruiting teams for pre-placement talks, scheduling 18 company sessions and 2,000+ student attendances.',
  },
  {
    position: 'Chief Editor, Tech Magazine',
    organisation: 'Tech Magazine, NIT Warangal',
    startDate: '2024-03-01',
    endDate: '2025-02-28',
    isCurrent: false,
    posdescription:
      '– Edited 6 issues of the campus tech magazine with a 15-member writing team, growing print circulation 25 percent per semester.',
  },
]

// Achievements & certifications: 10 distinct hackathons, certifications,
// competitive-programming ranks and awards with issuers/dates woven into the
// 120-200 character descriptions. achtitle/achdesc stay STRICTLY inside the
// builder's TextEntry charset (letters/digits/space/.,'&/()- — no %, :, ;,
// em/en dashes, quotes or +) so QuickCraft-handoff drafts never trip
// /edit_resume field validation.
const ACHIEVEMENTS = [
  {
    achtitle: 'Smart India Hackathon Finalist',
    achdesc:
      'Won a top-10 finalist position at the national Smart India Hackathon, leading a six-member team that built an AI crop advisory prototype judged by 200 industry experts.',
  },
  {
    achtitle: 'AWS Certified Cloud Practitioner',
    achdesc:
      'Earned the AWS Certified Cloud Practitioner credential from Amazon Web Services, validating foundational knowledge of cloud economics, security and core AWS services.',
  },
  {
    achtitle: 'Codeforces Specialist Rank',
    achdesc:
      'Achieved a Specialist rank on Codeforces with a peak rating of 1400, solving 600 problems across 3 contest divisions and 2 years of weekly practice.',
  },
  {
    achtitle: 'NPTEL Elite Silver Certification',
    achdesc:
      'Secured an Elite Silver certificate in the NPTEL Database Management Systems course, placing in the top 5 percent of 40,000 candidates nationwide.',
  },
  {
    achtitle: 'Hackathon Winner, HackVerse 2.0',
    achdesc:
      'Won first place at HackVerse 2.0 hosted by NIT Rourkela, building a disaster-response coordination dashboard for 3,000 affected users in 36 hours.',
  },
  {
    achtitle: 'Microsoft Learn Student Ambassador',
    achdesc:
      'Selected as a Microsoft Learn Student Ambassador, mentoring 80 peers in cloud fundamentals and delivering 6 campus sessions for the developer community.',
  },
  {
    achtitle: 'Deloitte Data Analytics Job Simulation',
    achdesc:
      'Completed the Deloitte Forage data analytics simulation, applying forensic-style technology analysis to a client dataset and presenting findings to 2 reviewers.',
  },
  {
    achtitle: 'Certified Kubernetes Application Developer',
    achdesc:
      'Earned the Certified Kubernetes Application Developer credential from the Linux Foundation, demonstrating hands-on cluster deployment and observability skills.',
  },
  {
    achtitle: 'Gold Medal, Inter-NIT Chemical Engineering Meet',
    achdesc:
      'Bagged the gold medal at the inter-NIT Chemical Engineering technical meet, competing against 12 institutes in 4 event categories.',
  },
  {
    achtitle: 'TensorFlow Developer Certificate',
    achdesc:
      'Earned the TensorFlow Developer Certificate from Google, validating end-to-end deep learning skills across 4 image-classification exam exercises.',
  },
]

// --- Builder ------------------------------------------------------------------
// Maps the stress-test baseline onto the PUT /api/vault payload: fresh UUID v4
// vault_id on all 60 entries + canonical skill sanitization (skillstack capped
// at 5 tags, exactly like the editor's save path; skillList uncapped like
// TagInputNoLimit). personalDetails spreads all 14 keys verbatim (Phase 1 —
// including the optional organisationalEmail).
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