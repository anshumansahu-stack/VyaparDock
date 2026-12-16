
[2026-12-09] - Frontend: Unify Karman-o-meter Input & Results UI, Update Gauge Copy & Refine Micro-Animations

• Files Deleted:
	• src/components/Karman_o_meter/ROMComps/Column.jsx
• Files Created:
	• None
• Files Modified:
	• src/index.css
	• src/components/Karman_o_meter/KarmanOMeter.jsx
	• src/components/Karman_o_meter/KarmanResultsPage.jsx
	• src/components/Karman_o_meter/ROMComps/NotSubmitted.jsx
	• src/components/Karman_o_meter/ROMComps/TitleText.jsx
	• src/components/Karman_o_meter/ROMComps/WelcomeText.jsx
	• src/components/Karman_o_meter/ROMComps/AboutText.jsx
	• src/components/Karman_o_meter/ROMComps/InputFields/FileEntry.jsx
	• src/components/Karman_o_meter/ROMComps/InputFields/TextAreaEntry.jsx
	• src/components/Karman_o_meter/ResultsComps/ScoreGauge.jsx
• Changes Made:
	• Updated the ScoreGauge Cosine Match caption to "Cosine Match compares the weighted skill overlap between your resume and the job description." while keeping the JD Coverage caption and toggle transitions intact.
	• Rebuilt the /karman-o-meter input view (NotSubmitted.jsx) as a single centered max-w-3xl column — teal status pill badge (TitleText), dominant "Vyapar-Ready?" headline with accent (WelcomeText), softened slate supporting copy (AboutText), and a unified glassmorphic slate form card — and removed the old two-column layout with the image_1.png illustration (Column.jsx deleted, its import removed from KarmanOMeter.jsx).
	• Restyled FileEntry.jsx as a dashed glassmorphic dropzone (drag & drop + click) with hover states and icon micro-animation, plus an animated attached-file card (PDF icon, truncated filename, PDF/size and Ready badges) with a rose-hover Remove button; TextAreaEntry.jsx now uses dark slate glass styling with a word/character counter and a clear-text micro-button.
	• Styled the "Analyse Resume" CTA as an emerald-teal primary button (hover lift, active scale, disabled state) with an inline spinner while submitting.
	• Added reusable GPU-accelerated fadeInUp/scaleIn keyframes and .animate-fade-in-up / .animate-scale-in utilities in src/index.css, applied staggered entrance delays across NotSubmitted.jsx (badge → headline → subtitle → form card) and KarmanResultsPage.jsx (header → score gauge card → strengths/missing panels → bottom action bar) using the shared cubic-bezier(0.16, 1, 0.3, 1) curve.
	• Kept all ROMContext logic, validation, API calls (config.karmanMeterEndpoint), sessionStorage persistence, and routes 100% intact.

[2026-12-09] - Frontend: Migrate to karman_o_meter, Replace Submitted with KarmanResultsPage & Consume Dual Diagnostic Payload

• Files Deleted:
	• src/components/Karman_o_meter/ROMComps/Submitted.jsx and src/components/Karman_o_meter/ROMComps/Submitted/
• Files Created:
	• src/components/Karman_o_meter/KarmanResultsPage.jsx
	• src/components/Karman_o_meter/ResultsComps/ScoreGauge.jsx
	• src/components/Karman_o_meter/ResultsComps/SkillPill.jsx
	• src/components/Karman_o_meter/ResultsComps/ShareMenu.jsx
	• src/components/Karman_o_meter/ResultsComps/clipboard.js
• Files Modified:
	• src/App.jsx
	• src/config.js
	• src/index.css
	• src/components/Navbar.jsx
	• src/components/Home/Hero.jsx
	• src/components/Karman_o_meter/KarmanOMeter.jsx
	• src/components/Karman_o_meter/ROMContext.jsx
	• src/components/Karman_o_meter/ROMComps/NotSubmitted.jsx
	• src/components/Create_Resume/CreateResume.jsx
• Changes Made:
	• Migrated all routes, navigation links, and backend API calls from resume_o_meter / resume-o-meter to karman_o_meter / karman-o-meter while preserving <Navbar /> layout.
	• Updated ROMContext and sessionStorage persistence to consume the expanded backend payload (scores.cosine, scores.coverage, matched_skills, missing_skills, matched_keywords, missing_keywords, summary_counts, and job_title).
	• Built standalone /karman-o-meter/results page with dual-tone animated SVG ScoreGauge, Cosine vs. Coverage switch, color-graded animated skill/keyword pills, score simulator nudge, Share Output menu, and /create-resume suggested skills handoff.

[2026-12-10] - Frontend: Add Dual-Mode CV Enhancement Handoff, AI Form Auto-Fill & Iterative Refinement Studio

• Files Deleted:
	• None
• Files Created:
	• src/components/Create_Resume/FormEntry/FEComponents/AICopilotBar.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/aiDraftUtils.js
• Files Modified:
	• src/config.js
	• src/index.css
	• src/components/Karman_o_meter/ROMContext.jsx
	• src/components/Karman_o_meter/KarmanOMeter.jsx
	• src/components/Karman_o_meter/KarmanResultsPage.jsx
	• src/components/Create_Resume/CreateResume.jsx
• Changes Made:
	• Added named exports API_BASE_URL and GENERATE_RESUME_DRAFT_ENDPOINT (`${API_BASE_URL}/generate-resume-draft`) to src/config.js, also exposed as config.generateResumeDraftEndpoint for parity with karmanMeterEndpoint.
	• ROMContext.normalizeDiagnostic now accepts an optional extras argument and preserves extracted_resume_text (returned by the analyse endpoint) plus the submitted job_description text; persistResults normalizes defensively before writing sessionStorage 'karman_results', so both context state and sessionStorage carry the grounding payload. KarmanOMeter passes the submitted JD via extras.
	• KarmanResultsPage bottom CTA renamed from "Take me to Resume Builder →" to "Enhance CV in Resume Builder →" and now opens a dark glassmorphic Enhancement Mode Selector modal (slate/emerald/indigo palette, animate-scale-in + animate-backdrop-fade). Option A "Auto-Draft with AI Bot" (glowing teal/indigo ✨ AI Bot badge) shows an inline "Drafting tailored CV from your profile..." loading state, disables duplicate clicks, and POSTs { resume_text, job_description, job_title, matched_skills, missing_skills } to /generate-resume-draft; on 200 it saves { draft, warnings, iteration, job_description } to sessionStorage 'vyapardock_ai_resume' and navigates to /create-resume, while errors or missing extracted_resume_text render a rose error banner with a 1-click "Continue Manually Instead" fallback. Option B "Enhance Manually" clears any stale vyapardock_ai_resume and navigates to /create-resume with { state: { suggestedSkills: missing_skills } }, preserving the existing suggested-skills banner workflow.
	• CreateResume.getCachedData now checks sessionStorage 'vyapardock_ai_resume' FIRST (before the vyapardock_resume_cache SweetAlert2 prompt): it normalizes the payload's draft into the exact 19-key form schema via normalizeAiDraft (13 string keys never null, valid arrays for education/experiences/projects/technicalskills/responsibilities/achievementsandcertifications, non-empty skillList arrays, "Present" endDate when isCurrent), persists it to localStorage 'vyapardock_resume_cache', initializes aiDraftMeta { active, warnings, iteration, jobDescription }, seeds draftHistory with [cleanDraft], and returns cleanDraft so useForm({ defaultValues: getCachedData }) hydrates on initial render without an empty-form flash. handleResetAllData also clears the AI handoff + studio state.
	• New AICopilotBar ("AI Resume Studio Bar") rendered at the top of CreateResume.jsx whenever aiDraftMeta.active: amber/slate transparency & counterfeit banner ("AI-drafted from your uploaded resume & target JD. Please review [VERIFY] tags and confirm all dates, metrics, and skills are truthful before exporting."), backend warnings rendered as pills in a collapsible <details> strip, a collapsible layout, "Draft v{iteration}" version badge with an "Undo / Previous Version" button (enabled when draftHistory.length > 1) that pops the prior snapshot via methods.reset + localStorage sync (PagePreview stays live through watch()), a refinement input (placeholder "Tell AI what to refine (e.g., 'Quantify project impact' or 'Emphasize SQL')...") with Refine button + 3 quick chips ("Quantify impact with metrics", "Integrate missing JD keywords", "Make bullets sharper & concise") that POSTs { resume_text, job_description, current_draft: methods.getValues(), refinement_instruction } to /generate-resume-draft and swaps in the refined draft (pushing the current snapshot onto draftHistory and incrementing the version), and an "Approve & Finalize" approval gate that recursively strips [VERIFY]/(VERIFY) markers from all string fields and category titles, resets + persists the clean CV, removes 'vyapardock_ai_resume', deactivates the bar, and navigates to /create_resume/view_form.
	• aiDraftUtils.js centralizes normalizeAiDraft (schema-safe draft normalization) and stripVerifyMarkers (recursive [VERIFY] removal) shared by CreateResume and AICopilotBar.
	• Added .animate-backdrop-fade (modal backdrop fade) and .animate-ai-glow (pulsing teal/indigo box-shadow glow for AI badges) keyframes + utilities to src/index.css.

