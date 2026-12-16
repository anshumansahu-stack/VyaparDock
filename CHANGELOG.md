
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

[2026-12-17] - Frontend: Fix Gradient Background Clipping & Migrate PDF Export from Rasterized html2pdf to Native Vector ATS-Selectable Print Pipeline

• Files Deleted:
	• None
• Files Created:
	• None
• Files Modified:
	• src/index.css
	• src/App.jsx
	• src/components/Navbar.jsx
	• src/components/UniversalWrapper.jsx
	• src/components/Create_Resume/CreateResume.jsx
	• src/components/Create_Resume/FormEntry/FormEntry.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/Stepper/Stepper.jsx
	• src/components/Create_Resume/PagePreview/PagePreview.jsx
• Changes Made:
	• **Layout overflow fix (Task 1):** Changed `#root` from `height: 100vh` to `min-height: 100vh` in src/index.css so pages with vertical banners or dynamic content expand smoothly instead of clipping their backgrounds. Scoped the previous global `* { transition-property: all }` rule inside `@media screen` and restricted it to visual-only properties (color, background-color, border-color, opacity, box-shadow, transform, filter, backdrop-filter — width/height/margin/padding excluded), so expanding the AICopilotBar or suggestedSkills banner, container height changes, and print layout no longer animate sluggishly.
	• **Full-bleed gradient shell:** Lifted the `linear-gradient(to left, #2c5364, #203a43, #0f2027)` background in CreateResume.jsx onto a full-bleed `create-resume-shell min-h-screen w-full box-border flex flex-col items-center py-6 px-4` outer wrapper (replacing the old fixed `my-[5vh] h-[80%]/h-full` sizing), so the background always covers the entire viewport plus any scrollable overflow. UniversalWrapper.jsx received the same treatment (`h-screen` → `app-shell min-h-screen w-full`), which was the second clipping culprit wrapping every routed page.
	• **Banner-aware flex sizing:** Fixed the CreateResume content row's conditional height class to account for **both** banners — `(showSuggestedBanner || aiDraftMeta?.active) ? 'flex-1 min-h-0' : 'h-full'` — so the form/preview row shrinks correctly whether the suggestedSkills banner or the AI Studio bar is expanded. Removed the now-unused `isLastIndex` local from CreateResume.jsx.
	• **FormEntry internal scrolling:** FormEntry.jsx now renders a `form-shell w-2/3 min-h-[75vh] max-h-[85vh]` column (with `min-h-full! max-h-none! w-[51vw]` on the view_form route) and wraps `<Outlet/>` in a `form-body w-full min-h-0 flex-1 overflow-y-auto no-scrollbar` region, so long forms scroll internally while `<LiveScore />` and the `<Stepper />` stay pinned and accessible without cutting off background styling.
	• **Vector PDF export (Task 2):** Replaced the rasterized `html2pdf.js`/`html2canvas` pipeline in `downloadResume()` with native `window.print()`. The function now temporarily sets `document.title` to `${liveData?.firstname || 'VyaparDock'}_${liveData?.lastname || 'Resume'}` before printing so browsers default to a clean `FirstName_LastName.pdf` filename, restores the original title (and `setIsPrinting(false)`) via an idempotent `finishPrint` handler bound to `window.onafterprint` with a 60-second safety fallback timeout, and shows an info toast guiding the user to "Save as PDF". Removed the `html2pdf` import from CreateResume.jsx and the unused one from Stepper.jsx; exported PDFs now contain 100% selectable, OCR/ATS-parseable vector text with crisp typography instead of a flat bitmap.
	• **Comprehensive @media print rules:** Added `@page { size: A4 portrait; margin: 10mm; }` plus a full print stylesheet in src/index.css: all transitions/animations/box-shadows disabled during print; `.no-print` and `.Toastify` hidden; `html`, `body`, `#root`, `.app-shell`, and `.create-resume-shell` reset to `background: #fff` with `margin/padding: 0`, `height/min-height: auto`, `overflow: visible`; `.form-shell`/`.form-body` un-clipped (`max-height: none`, `overflow: visible`, `width: 100%`); and `.papertoprint` forced to `width: 100% !important; max-width: none !important; box-shadow: none !important; overflow: visible !important; height: auto !important; color: #000 !important; background: #fff !important` with the existing `.papertoprint > div { break-inside: avoid }` page-break rules retained.
	• **Print-hidden UI chrome:** Added the `no-print` utility class to the `<Navbar />` root, the suggestedSkills banner, the PagePreview column (so the duplicate preview copy never prints on non-view_form routes — PagePreview already returns null on view_form), and the global react-toastify `<ToastContainer className="no-print" />` in App.jsx. `<LiveScore />`, `<Stepper />`, and `<AICopilotBar />` already carried Tailwind `print:hidden` and continue to be excluded from print output.
	• **Verification:** `npm run build` completes successfully (exit code 0, 201 modules transformed, built in ~0.6s); the only build advisory is the pre-existing >500 kB chunk-size note caused by the 1.3 MB hero_bg.png asset, unrelated to these changes. Remaining `npm run lint` findings are pre-existing repo-wide issues (unused `React` imports etc.); this change removed one of them (the dead html2pdf import in Stepper.jsx) and added none.

[2026-12-17] - Frontend: Phase 2 — Dedicated AI Resume Studio Workspace & Multi-Template Resume Switcher (Classic / Modern / Minimal)

• Files Deleted:
	• None (html2pdf.js dependency uninstalled — see below)
• Files Created:
	• src/components/Create_Resume/PagePreview/TemplateSwitcher.jsx
	• src/components/Create_Resume/FormEntry/AIResumeStudio.jsx
• Files Modified:
	• src/components/Create_Resume/CreateResume.jsx
	• src/components/Create_Resume/PagePreview/PagePreview.jsx
	• src/components/Create_Resume/PagePreview/PageComponent/Page.jsx
	• src/components/Create_Resume/PagePreview/PageAuxiliaries/TitleField.jsx
	• src/components/Create_Resume/PagePreview/PageAuxiliaries/Separator.jsx
	• src/components/Create_Resume/PagePreview/PageComponent/Header/Header.jsx
	• src/components/Create_Resume/PagePreview/PageComponent/TechnicalSkills/SkillComps/SkillBlock/Skills.jsx
	• src/index.css
	• package.json / package-lock.json (html2pdf.js removed)
• Changes Made:
	• **Multi-template system (Task 1):** CreateResume.jsx now owns a `selectedTemplate` state ('classic' | 'modern' | 'minimal', default 'classic') initialized from `localStorage 'vyapardock_resume_template'` (validated against the allowed IDs) and a `setSelectedTemplate` setter that persists every choice back to localStorage; both are exposed through `DataContext.Provider` alongside the new `studioMode` / `setStudioMode`. Page.jsx applies `data-template={selectedTemplate}` on the `.papertoprint` root while preserving `@container` sizing, `.papertoprint`, and the vector print pipeline.
	• **TemplateSwitcher.jsx (new):** a sleek `no-print` pill bar (Classic / Modern / Minimal, with per-template hover hints and `aria-pressed` state) rendered above the live preview in PagePreview.jsx, inside the AI Resume Studio right pane, and as the `/create_resume/view_form` header bar in CreateResume.jsx — so the template can be switched on both the builder and the final print page.
	• **Template-aware typography:** TitleField.jsx renders per template — classic keeps the current `EB_Garamond` uppercase serif; modern uses a crisp geometric sans (`font-sans`, Tailwind system stack standing in for Inter) in deep slate `#0f2942` with a subtle teal `#0d9488` left-accent bar that prints dark slate (`print:bg-[#0f2942]`); minimal uses an editorial Georgia serif with understated uppercase `tracking-[0.18em]` slate-800 labels. Separator.jsx switches between solid `border-b-2 border-black` (classic), crisp `border-b-2 border-[#0f2942]` (modern), and lightweight `1px border-slate-400` (minimal). Header.jsx adjusts its framing rule per template (teal bottom rule for modern, 1px slate rule + extra breathing room for minimal). Skills.jsx renders compact pill-styled skill badges under the modern template (with print-safe black-outline variants) while classic/minimal keep the comma-separated string.
	• **Dedicated AI Resume Studio workspace (Task 2):** CreateResume.jsx gained a `studioMode` state ('ai' | 'manual') that auto-defaults to 'ai' via `useEffect` whenever `aiDraftMeta.active` turns true (AI Bot handoff), plus a sleek segmented toggle pill at the top (`✨ AI Studio` vs `📝 Step-by-Step Form`, `no-print`, hidden on view_form) that switches modes at any time without losing `methods.getValues()` state — both modes share the single react-hook-form instance. `handleResetAllData` also exits studio mode. When `studioMode === 'ai'` (and not on view_form), the new AIResumeStudio replaces the narrow FormEntry + PagePreview pair and the AICopilotBar is suppressed to avoid duplicate controls.
	• **AIResumeStudio.jsx (new):** split-pane workspace — LEFT pane (`w-full lg:w-[48%]`, `no-print`): transparency & [VERIFY] notice, glowing 🤖 AI Studio badge + `Draft v{iteration}` counter + Undo button over `draftHistory`, collapsible backend-warnings strip, iterative refinement prompt + 4 quick chips ("Quantify impact with metrics", "Integrate missing JD keywords", "Make bullets sharper & concise", "Tailor summary & role title") posting to `/generate-resume-draft` with sessionStorage grounding from `readStoredResults()`, and an Inline Quick-Edit Inspector with accordion cards for Header & Contact, Skills, Experience, Projects, Education, and Achievements bound directly to `methods.register` / `methods.setValue` (array-index paths like `experiences.0.jobtitle`; comma-list editors for `skillList`/`skillstack` that re-sync on AI resets) — every field containing `[VERIFY]` shows a subtle amber badge and each card tallies its [VERIFY] count, so users can verify/edit inline without navigating the 7 stepper routes. Bottom sticky action bar: **✓ Approve & Finalize →** (strips [VERIFY] markers via `stripVerifyMarkers`, persists cache, deactivates the draft, navigates to `/create_resume/view_form`) and **⬇ Save PDF** (invokes the vector `downloadResume()`). RIGHT pane (`w-full lg:w-[52%]`): live TemplateSwitcher + full-scale interactive `<Page />` preview that updates in real time as the AI refines or the user edits inline.
	• **Print pipeline preserved for both features:** the studio left pane carries `no-print`, and new `@media print` rules in src/index.css flatten `.studio-split` to block layout and reset `.studio-pane-right` / `.studio-preview` to `width: 100%`, `height: auto`, `max-height: none`, `overflow: visible`, `box-shadow: none` so the `.papertoprint` sheet inside always prints full-width with 100% selectable vector text under every template (classic/modern/minimal all use `cqw`-scaled real text).
	• **Cleanup (Task 3):** verified zero remaining `html2pdf` references in src, then ran `npm uninstall html2pdf.js` — the dependency (and its html2canvas/jspdf tree) is fully removed from package.json, package-lock.json, and node_modules.
	• **Verification:** `npm run build` passes with zero errors (exit code 0, built in ~0.6s); the only advisory remains the pre-existing >500 kB chunk-size note from the 1.3 MB hero_bg.png asset. One import-path bug introduced during development (DataContext depth in Skills.jsx) was caught by the build and fixed (`../../../../../DataContext`).

