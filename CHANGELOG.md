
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
	• **Dedicated AI Resume Studio workspace (Task 2):** CreateResume.jsx gained a derived `studioMode` value ('ai' | 'manual') — computed as `studioModeOverride ?? (aiDraftMeta.active ? 'ai' : 'manual')`, so it auto-defaults to 'ai' whenever the AI Bot handoff is active (no effect / no setState-in-effect, lint-clean under react-hooks v7) unless the user explicitly overrides it — plus a sleek segmented toggle pill at the top (`✨ AI Studio` vs `📝 Step-by-Step Form`, `no-print`, hidden on view_form) that switches modes at any time without losing `methods.getValues()` state — both modes share the single react-hook-form instance. `handleResetAllData` also exits studio mode. When `studioMode === 'ai'` (and not on view_form), the new AIResumeStudio replaces the narrow FormEntry + PagePreview pair and the AICopilotBar is suppressed to avoid duplicate controls.
	• **AIResumeStudio.jsx (new):** split-pane workspace — LEFT pane (`w-full lg:w-[48%]`, `no-print`): transparency & [VERIFY] notice, glowing 🤖 AI Studio badge + `Draft v{iteration}` counter + Undo button over `draftHistory`, collapsible backend-warnings strip, iterative refinement prompt + 4 quick chips ("Quantify impact with metrics", "Integrate missing JD keywords", "Make bullets sharper & concise", "Tailor summary & role title") posting to `/generate-resume-draft` with sessionStorage grounding from `readStoredResults()`, and an Inline Quick-Edit Inspector with accordion cards for Header & Contact, Skills, Experience, Projects, Education, and Achievements bound directly to `methods.register` / `methods.setValue` (array-index paths like `experiences.0.jobtitle`; comma-list editors for `skillList`/`skillstack` that re-sync on AI resets) — every field containing `[VERIFY]` shows a subtle amber badge and each card tallies its [VERIFY] count, so users can verify/edit inline without navigating the 7 stepper routes. Bottom sticky action bar: **✓ Approve & Finalize →** (strips [VERIFY] markers via `stripVerifyMarkers`, persists cache, deactivates the draft, navigates to `/create_resume/view_form`) and **⬇ Save PDF** (invokes the vector `downloadResume()`). RIGHT pane (`w-full lg:w-[52%]`): live TemplateSwitcher + full-scale interactive `<Page />` preview that updates in real time as the AI refines or the user edits inline.
	• **Print pipeline preserved for both features:** the studio left pane carries `no-print`, and new `@media print` rules in src/index.css flatten `.studio-split` to block layout and reset `.studio-pane-right` / `.studio-preview` to `width: 100%`, `height: auto`, `max-height: none`, `overflow: visible`, `box-shadow: none` so the `.papertoprint` sheet inside always prints full-width with 100% selectable vector text under every template (classic/modern/minimal all use `cqw`-scaled real text).
	• **Cleanup (Task 3):** verified zero remaining `html2pdf` references in src, then ran `npm uninstall html2pdf.js` — the dependency (and its html2canvas/jspdf tree) is fully removed from package.json, package-lock.json, and node_modules.
	• **Verification:** `npm run build` passes with zero errors (exit code 0, built in ~0.6s); the only advisory remains the pre-existing >500 kB chunk-size note from the 1.3 MB hero_bg.png asset. One import-path bug introduced during development (DataContext depth in Skills.jsx) was caught by the build and fixed (`../../../../../DataContext`). A targeted ESLint sweep over every new/modified Phase 2 file confirmed zero new findings — the two temporary ones (`react-hooks/set-state-in-effect` for the studio-mode effect, `react-refresh/only-export-components` for the TemplateSwitcher constant export) were refactored away (derived `studioModeOverride` state; module-private `RESUME_TEMPLATES`), leaving only the repo-wide pre-existing `'React' is defined but never used` convention pattern.

[2026-12-17] - Frontend: Fix A4 Vector Print Scale, Rebrand AI Assistant to "Garud — The VyaparBot" & Merge AIResumeStudio into the Unified Step-by-Step Builder

• Files Deleted:
	• src/components/Create_Resume/FormEntry/AIResumeStudio.jsx (Phase 2 split-view fork, merged back into the unified builder)
• Files Created:
	• src/components/Create_Resume/FormEntry/FEComponents/GarudFieldButton.jsx
• Files Modified:
	• src/index.css
	• src/components/Create_Resume/CreateResume.jsx
	• src/components/Create_Resume/FormEntry/FormEntry.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/AICopilotBar.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/OutletComps/ProfessionalExperience.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/OutletComps/Projects.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/OutletComps/PositionsOfResponsibility.jsx
	• src/components/Karman_o_meter/KarmanResultsPage.jsx
• Changes Made:
	• **A4 print scale fix (Task 1):** Child components (Header/Education/TitleField/TextFieldContainer etc.) size text & spacing in `cqw` container-query units relative to the `@container` `.papertoprint` sheet; during `window.print()` the browser evaluated those units against an unexpanded/narrow container, shrinking exported PDF text. Fixed in src/index.css: `@page` margin tightened to `8mm`, and `.papertoprint` is now locked inside `@media print` to exact A4 printable dimensions — `container-type: inline-size`, `width/min-width/max-width: 194mm` (210mm − 2×8mm margins), `min-height: 281mm` (297mm − 2×8mm), `height: auto`, `margin: 0 auto`, `padding: 6mm`, white background, black text, `zoom: 1`, and `-webkit-print-color-adjust/print-color-adjust: exact` — so every `cqw` unit resolves against full paper scale while all text remains 100% selectable vector type for ATS/OCR parsing.
	• **Ancestor de-compression (Task 1):** every ancestor of `.papertoprint` is now force-flattened in `@media print` with `display: block !important; width: 100% !important; overflow: visible !important; transform: none !important; zoom: 1 !important; scale: 1 !important` — `html/body`, `#root/.app-shell/.create-resume-shell`, `.form-shell` (which additionally strips the new glassmorphic chrome: transparent background, no border/shadow/radius/backdrop-filter), `.form-body`, and the CreateResume content row via a new `.resume-content-row` class (also zeroes its flex `gap`). The dead Phase 2 `.studio-split` / `.studio-pane-right` / `.studio-preview` print rules were removed along with AIResumeStudio itself.
	• **Single-sheet print guarantee (Task 1):** `downloadResume()` in CreateResume.jsx was split into `triggerPrint()` (the existing title-swap + `window.print()` + `afterprint`/fallback cleanup) plus a route guard: when invoked off `view_form` (where the live PagePreview `.papertoprint` copy is `.no-print` and hidden), it toasts, navigates to `/create_resume/view_form`, and fires `triggerPrint()` after a 500 ms mount delay — guaranteeing exactly ONE full-scale 194 mm `.papertoprint` page prints at any entry point.
	• **Garud rebrand (Task 2):** the KarmanResultsPage Enhancement Mode Selector now leads with **"Enhance using Garud"** carrying a glowing **"🦅 The VyaparBot"** badge and the subtitle "Auto-parses your uploaded resume & tailors bullets + missing skills to this JD."; the loading state reads "Garud is drafting your tailored CV..."; the secondary option is renamed **"Edit Manually in Builder"**; and the missing-resume-text error now says "Garud cannot draft from it yet."
	• **Unified Step-by-Step workspace (Task 3):** the Phase 2 `AIResumeStudio.jsx` split-view fork and its `studioMode` state / segmented "✨ AI Studio vs 📝 Step-by-Step Form" toggle were removed from CreateResume.jsx — every user now enters the single unified stepper builder alongside the live PagePreview + TemplateSwitcher. In its place a `garudOpen` state powers a sleek **"✨ Ask Garud"** pill (rendered when no Garud draft is active, `no-print`, hidden on view_form) that opens the copilot strip on demand in manual mode; `handleResetAllData` closes it. `draftHistory` / `setDraftHistory` are now exposed through `DataContext.Provider` so deeply nested form components can feed the version stack.
	• **Garud Copilot Strip (Task 3):** AICopilotBar.jsx is rebranded end-to-end as **"🦅 Garud — The VyaparBot"** (badge, transparency banner "Garud drafted this from your uploaded resume & target JD…", refine placeholder "Tell Garud what to refine…", grounding-error copy, success toast "Garud refined your CV draft 🦅"). It auto-expands whenever `aiDraftMeta.active` is true, keeps Draft v{N} / Undo / quick-refinement chips / Approve & Finalize intact, and accepts an optional `onClose` prop — CreateResume passes it only in manual mode, rendering a ✕ dismiss button so the strip can be closed when no draft is active.
	• **Glassmorphic FormEntry + [VERIFY] indicator (Task 3):** FormEntry.jsx now shares Garud's dark glass aesthetic (`bg-slate-900/75 backdrop-blur-md border border-slate-700/60 rounded-2xl shadow-2xl` on the `form-shell`), and recursively counts every `[VERIFY]`/`(VERIFY)` marker inside `liveData` — when any exist, a subtle amber indicator strip ("N unverified Garud items in this draft — review them while stepping through, or ask 🦅 Garud to polish before exporting.", `no-print`) appears between LiveScore and the scrollable form body so unverified AI additions are spotted while stepping through sections.
	• **Targeted per-section Garud refinement (Task 3):** new reusable `GarudFieldButton.jsx` renders a compact teal "✨ Refine with Garud" pill (with inline spinner) next to the description labels of ProfessionalExperience (`experiences[i].jobdescription`), Projects (`projects[i].projectdescription`), and PositionsOfResponsibility (`responsibilities[i].posdescription`). On click it grounds via `readStoredResults()` (warns with a friendly toast when no Karman-o-meter audit exists), POSTs `{ resume_text, job_description, current_draft: methods.getValues(), refinement_instruction: "Refine and quantify only <section>[i] bullet points using strong action verbs and measurable impact aligned with the JD. Keep all other sections unchanged." }` to `GENERATE_RESUME_DRAFT_ENDPOINT`, pushes the pre-enhancement snapshot onto `draftHistory` (so the strip's Undo still works), surgically writes back ONLY that one field via `methods.setValue(path, text, { shouldDirty, shouldTouch })`, syncs `vyapardock_resume_cache`, and confirms with "Garud enhanced your bullets! 🦅" — letting users polish individual bullet blocks without regenerating the whole resume.
	• **Verification:** `npm run build` passes with zero errors (exit code 0, built in ~1.6s); the only advisory remains the pre-existing >500 kB chunk-size note. One import-path bug introduced during development (config depth in GarudFieldButton.jsx, `../../../config` → `../../../../config`) was caught by the build and fixed. A targeted ESLint sweep over all 8 touched files confirmed zero new findings — all 30 reported problems are pre-existing repo-wide patterns (`'React' is defined but never used`, unused destructured vars in the OutletComps, legacy exhaustive-deps warnings). A repo-wide grep confirmed zero lingering `AIResumeStudio` / `studioMode` / `studio-*` references after the file deletion.

[2026-12-17] - Frontend: Floating Garud FAB + Popover & Balanced 50/50 Viewport-Locked Step-by-Step + Live Preview Layout

• Files Deleted:
	• None
• Files Created:
	• None
• Files Modified:
	• src/components/Create_Resume/CreateResume.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/AICopilotBar.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/aiDraftUtils.js
	• src/components/Create_Resume/FormEntry/FormEntry.jsx
	• src/components/Create_Resume/PagePreview/PagePreview.jsx
	• CHANGELOG.md
• Changes Made:
	• **Floating Garud FAB + popover (Task 1):** AICopilotBar.jsx was refactored from a top in-flow banner — which pushed the whole builder layout down — into a floating bottom-right widget. The trigger is a `fixed bottom-6 right-6 z-50` circular glassmorphic orb (`h-14 w-14 rounded-full bg-gradient-to-br from-teal-500 to-indigo-600 hover:scale-105 active:scale-95 shadow-2xl`, `print:hidden` + `no-print`) displaying 🦅 with a clean hover tooltip ("Garud — The VyaparBot") and a pulsing amber notification dot (animate-ping) whenever `aiDraftMeta?.active` is true OR any `[VERIFY]` markers remain in the live form (counted via the new shared `countVerifyTokens` export from aiDraftUtils.js over `methods.watch()`). Clicking the orb toggles a `fixed bottom-24 right-6 z-50 w-[92vw] max-w-md` glassmorphic popover (`animate-scale-in`, `max-h-[70vh] overflow-y-auto`, `print:hidden`) that preserves EVERY original control: 🦅 Garud — The VyaparBot header badge, `Draft v{N}` counter, ↩ Undo / Previous Version, the [VERIFY] transparency notice, collapsible backend-warnings strip, quick-refinement chips, custom refinement prompt + ✨ Refine (POST /generate-resume-draft with sessionStorage grounding), and the full-width ✓ Approve & Finalize gate (which now also collapses the popover before navigating to view_form). A ✕ minimize button collapses the popover cleanly back into the corner orb without losing state — the draft lives in react-hook-form / localStorage and only the internal `open` flag changes. Auto-open on arrival from "Enhance using Garud" is implemented with NO effects (lint-clean under react-hooks v7): CreateResume mounts the widget once, always, re-keyed on `aiDraftMeta.active` (`key={aiDraftMeta.active ? 'garud-active' : 'garud-idle'}`), so the `useState(() => Boolean(aiDraftMeta?.active))` initializer fires exactly once when the draft handoff lands — and resets to a closed orb after approve/reset.
	• **Top-bar cleanup (Task 1/2):** CreateResume.jsx removed the in-flow `<AICopilotBar />` slot, the `garudOpen` state (and its `handleResetAllData` line), and the "✨ Ask Garud" pill — the floating FAB now serves manual-mode access too, so the main split workspace starts cleanly right below `<Navbar />`.
	• **Leak-free viewport-locked backdrop (Task 2):** the CreateResume shell switched from an inline-style horizontal gradient with `py-6 px-4` to the Tailwind `bg-gradient-to-br from-[#0f2027] via-[#203a43] to-[#2c5364]` with `min-h-screen lg:min-h-0 lg:h-[calc(100vh-5rem)] lg:overflow-hidden flex flex-col items-center` — on desktop the shell is locked to 100vh minus a 5rem budget covering the ~4.56rem `<Navbar />`, so the page never extends downward and no gradient leaks below the fold (mobile keeps natural min-h-screen flow). The `create-resume-shell` class — and with it the A4 `@media print` reset (194mm sheet, 8mm page margins, ancestor de-compression) — remains 100% intact.
	• **Balanced 50/50 content row (Task 2):** the old `w-2/3` form box + `w-[24%]` preview rail with `gap-[2.75%]` and the banner-dependent `flex-1/h-full` conditional was replaced by `resume-content-row flex-1 min-h-0 w-full max-w-[1600px] mx-auto px-4 sm:px-6 pb-4 pt-2 flex flex-col lg:flex-row gap-5` — a balanced two-column split on desktop that stacks on mobile, still flattened for print by the existing `.resume-content-row` rules.
	• **FormEntry left half (Task 2):** the heavy legacy box was replaced with the sleek dark glassmorphic column `form-shell w-full lg:w-1/2 h-full min-h-0 flex flex-col overflow-hidden bg-slate-900/80 backdrop-blur-md border border-slate-700/60 rounded-2xl shadow-2xl p-5` (`lg:w-full!` on /view_form so the final sheet renders full-width). `<LiveScore />` and the compact amber `[VERIFY]` counter pill (now using the shared `countVerifyTokens` from aiDraftUtils.js instead of a local copy) stay pinned on top, the `<Outlet />` lives in a `form-body w-full min-h-0 flex-1 overflow-y-auto no-scrollbar pr-1` region — the ONLY scrolling area — and `<Stepper />` stays pinned at the bottom. All existing font combinations (EB_Garamond headings/labels, TextEntry / DateEntry / TextAreaEntry / TagInput) and every GarudFieldButton inline action are untouched.
	• **PagePreview right half (Task 2):** expanded from `w-[24%]` to `no-print w-full lg:w-1/2 lg:h-full min-h-0 flex flex-col bg-slate-900/50 backdrop-blur-sm border border-slate-700/50 rounded-2xl p-4 shadow-2xl`, rendering `<TemplateSwitcher className="mx-auto shrink-0" />` at the top and the live `<Page className="mt-3 flex-1 min-h-0! overflow-y-auto rounded-xl shadow-lg" />` below — the preview paper is now large, legible, and scrolls independently inside the locked viewport (`min-h-0!` deterministically overrides the sheet's own `min-h-[80%]` inside the flex column). /view_form still returns null here and renders `<Page />` full-width through FormEntry with the TemplateSwitcher header bar and all `downloadResume()` print rules intact.
	• **CSS leak audit (Task 3):** src/App.css audited — it contains only the `.bg-blue-grad` / `.bg-moonwalker` gradient utilities (used by SweetAlert2 customClass), SweetAlert2 button font rules, a bounce keyframe, and the Teko `@font-face`: no leaked margins, overflowing heights, or print rules. src/index.css audited — the `@media screen`-scoped visual-only transition rule, the `@page` A4 8mm block, and the full `.papertoprint` 194mm print pipeline are unchanged and leak-free; no CSS edits were required this phase.
	• **Verification:** `npm run build` passes with zero errors (exit code 0, built in ~3.2s); the only advisory remains the pre-existing >500 kB chunk-size note. A targeted ESLint sweep over all 5 touched files confirmed zero new findings (14 reported problems, all pre-existing: `'React' is defined but never used` convention pattern + legacy CreateResume unused-vars/exhaustive-deps). A grep confirmed zero lingering `garudOpen` / `onClose` / "Ask Garud" references after the refactor.

[2026-12-17] - Frontend: Single-Column Form Field Refactor & Removal of Vertical Dead Space Above the Stepper

• Files Deleted:
	• None
• Files Created:
	• None
• Files Modified:
	• src/components/Create_Resume/FormElements/Containers/FormDiv.jsx
	• src/components/Create_Resume/FormElements/Containers/FormSubDiv.jsx
	• src/components/Create_Resume/FormElements/Containers/FormSubSubDiv.jsx
	• src/components/Create_Resume/FormElements/Containers/ObjectContainer.jsx
	• src/components/Create_Resume/FormElements/Containers/TextEntryContainer.jsx
	• src/components/Create_Resume/FormElements/Containers/DescriptionContainer.jsx
	• src/components/Create_Resume/FormElements/Containers/MainForm.jsx
	• src/components/Create_Resume/FormElements/FormAuxiliaries/FormLabel.jsx
	• src/components/Create_Resume/FormElements/FormAuxiliaries/IsCurrentCheckerButton.jsx
	• src/components/Create_Resume/FormEntry/FormEntry.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/OutletComps/PersonalDetails.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/OutletComps/ProfessionalExperience.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/OutletComps/Projects.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/OutletComps/PositionsOfResponsibility.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/OutletComps/Education.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/OutletComps/TechnicalSkills.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/OutletComps/AchievementsAndCertifications.jsx
• Changes Made:
	• **Single-column field refactor (Task 1):** eliminated every 2-column horizontal layout that clipped `Employer:` / `End Date:` / `City:` inputs past the left-pane card border inside the 50/50 builder. `FormSubDiv` is now a clean `flex flex-col items-start gap-1.5 w-full` unit (was a fixed `w-90` `justify-between` row), `FormSubSubDiv` stacks with `gap-1 w-full`, `TextEntryContainer` stacks its groups with `flex w-full flex-col gap-3` (was `place-content-around gap-6` side-by-side), and `ObjectContainer` became a neutral `relative flex flex-col w-full gap-4` wrapper (was `border-white bg-white/5 p-10` with a PersonalDetails `flex-row place-content-around!` override). `FormDiv` now carries the cohesive dark slate glass surface specified for the refactor — `bg-slate-800/50 border border-slate-700/60 rounded-xl p-4 sm:p-5 w-full` with tight `gap-4` rows (was `gap-10`) — replacing the legacy purple `bg-blue-grad` surface, which was removed from `MainForm` along with its `h-4/5`, `px-20`, `items-center`, and nested `overflow-y-scroll` (the form now flows `h-auto` top-to-bottom with `gap-4`, and FormEntry's `form-body` is the single scroll region). `FormLabel` dropped its 200px `min-w-50` / 25px sizing for a compact `text-[17px]` shrink-to-fit label that sits cleanly above (or inline with the GarudFieldButton row) each full-width `w-full` input — zero horizontal overflow at any width. `IsCurrentCheckerButton` is now a left-aligned compact `self-start w-fit max-w-full flex items-center gap-2` row (was `justify-between w-60`) that sits neatly below the date inputs. TechnicalSkills & AchievementsAndCertifications were restructured from forced `flex-row!` + `min-w-1/4!` / `min-w-[55%]!` children into proper single-column `FormDiv` slate cards (category/title stacked above tags/description), and all OutletComps className overrides (`items-end!`, `min-h-18!`, `min-h-24!`, `flex-col!`, `min-w-70!`, `min-w-80`, `min-h-full!`) were stripped.
	• **Dead-space removal above the Stepper (Task 2):** removed every hardcoded viewport height (`h-[5vh]` / `h-[6vh]` RemoveButtons → compact `self-end px-4 py-2 text-base`; MainForm `h-4/5`; Education/ProfessionalExperience/Projects/PositionsOfResponsibility `min-h-18!` date rows) and all `justify-between` spacing from `FormDiv` / `FormSubDiv`, so form content flows naturally (`h-auto`, consistent `gap-4`) with no void between the last field and the bottom of the scroll region. `FormEntry.jsx` now wraps `<Stepper />` directly below the scrollable `form-body` in a tight `mt-3 pt-3 border-t border-slate-700/50 w-full shrink-0` separator — the stepper reads as attached to the form with zero dead vertical gap, while LiveScore + the amber [VERIFY] pill stay pinned on top.
	• **Preserved:** all existing font combinations (Braah One labels, Archivo Black FormTitle, EB_Garamond resume typography) and every `TextEntry` / `DateEntry` / `TextAreaEntry` / `TagInput` / `TagInputNoLimit` / `GarudFieldButton` control and validation object are untouched — the refactor is purely layout/spacing.
	• **Verification:** `npm run build` passes with zero errors (exit code 0, built in ~0.9s); the only advisory remains the pre-existing >500 kB chunk-size note. A targeted ESLint sweep over all 17 touched files confirmed zero new findings (only pre-existing patterns: `'React' is defined but never used`, legacy unused imports in Education/PersonalDetails/TechnicalSkills, legacy regex escapes, exhaustive-deps warnings). A repo grep confirmed zero residual `items-end!` / `min-h-*!` / `flex-row` / `place-content-around` / `bg-blue-grad` / `justify-between` / `w-90` / `h-[Nvh]` overrides anywhere in FormElements/ or FormEntry/ (the sole `flex-row` match is the legitimate `sm:flex-row` inside the Garud popover's refine input row).

[2026-12-17] - Frontend: Three Genuinely Distinct ATS Resume Templates — Classic Serif, Modern Teal & Executive Minimal (Google Fonts + Template-Driven Section Ordering)

• Files Deleted:
	• None
• Files Created:
	• None
• Files Modified:
	• index.html
	• src/index.css
	• src/components/Create_Resume/PagePreview/TemplateSwitcher.jsx
	• src/components/Create_Resume/PagePreview/PageComponent/Page.jsx
	• src/components/Create_Resume/PagePreview/PageComponent/Header/Header.jsx
	• src/components/Create_Resume/PagePreview/PageAuxiliaries/TitleField.jsx
	• src/components/Create_Resume/PagePreview/PageAuxiliaries/Separator.jsx
	• src/components/Create_Resume/PagePreview/PageComponent/TechnicalSkills/SkillComps/SkillBlock/Skills.jsx
	• src/components/Create_Resume/PagePreview/PageComponent/TechnicalSkills/SkillComps/SkillBlock/NameOfCategory.jsx
• Changes Made:
	• **Google Fonts integration (Task 1):** index.html now loads **Inter** (`wght@400;500;600;700`) alongside the existing **EB Garamond** variable-font request (`ital,wght@0,400..800`), which already covers the required classic-serif weights 400/500/600/700. src/index.css gained a template-scoping block keyed off the `data-template` attribute Page.jsx stamps on `.papertoprint`: each template sets a base font family on the sheet (classic → `'EB Garamond', Georgia, serif`; modern & minimal → `'Inter', ui-sans-serif, system-ui, sans-serif`), and the legacy font-family utilities baked into the section block components (`font-[Lora]`, `font-[Ibarra_Real_Nova]`, `font-[EB_Garamond]`) are remapped per template via `:is()` selectors whose (0,3,0) specificity beats the single-class Tailwind utilities — so every body block automatically speaks with one consistent voice per template (all-serif Garamond for Classic Serif; Inter for Modern Teal & Executive Minimal) with zero per-component edits. `@container` cqw sizing and the 194mm A4 `@media print` vector export are untouched, and `print-color-adjust: exact` is inherited from `.papertoprint`, so the teal accent bar/underline print crisply.
	• **Template-driven section ordering (Task 2):** Page.jsx now renders the 6 sections through a `SECTION_ORDER` map keyed by `selectedTemplate` — **classic:** Education → Experience → Projects → Technical Skills → Positions of Responsibility → Achievements; **modern (experience-first):** Experience → Technical Skills → Education → Projects → …; **minimal (experience & skills-forward):** Experience → Technical Skills → Projects → Education → …. Sections are mounted from a `SECTION_COMPONENTS` registry, and because each section component keeps its own active-step visibility logic, empty sections still preview when their step is focused in the Step-by-Step form.
	• **Three distinct header designs (Task 3.1):** Header.jsx was rewritten as a self-contained, liveData-driven component (the legacy icon-based HeaderComponents — Name/Role/Phone/Email/Address/Github/Linkedin — are no longer mounted; their files remain but are unused) rendering real selectable vector text in all three designs. **Classic Serif (Alexander J. Chen style):** centered uppercase EB Garamond name (`font-bold tracking-wide uppercase`), a centered role · org line, a single pipe-separated contact line (`City | Phone | Alt | Email | GitHub | LinkedIn` — empty fields dropped, GitHub/LinkedIn stay clickable anchors), anchored by a crisp full-width `border-b-2 border-black` rule. **Modern Teal (Sarah K. Martinez style):** left-aligned Inter `font-extrabold uppercase tracking-tight text-slate-900` name wrapped in a thick `border-l-4 border-teal-600 pl-[1.5cqw]` accent block, bullet-separated (`•`) contact row underneath, subtle `border-b border-slate-200` divider. **Executive Minimal (Marcus Vance style):** generous top breathing room (`pt-[1.6cqw]`), refined `font-normal tracking-[0.06em] text-slate-900` uppercase EB Garamond name, uppercase tracked `currRole` subtitle (`text-[1.3cqw] font-semibold tracking-[0.16em] uppercase text-slate-500`), a thin `border-b border-slate-300` rule, and the pipe-separated contact line below the rule. All header text is cqw-sized so it scales with the sheet and stays crisp at the 194mm print lock.
	• **Template-aware headings & dividers (Task 3.2):** TitleField.jsx — classic: bold uppercase EB Garamond `text-[2.1cqw]`; modern: bold uppercase Inter `text-slate-900` with a short teal accent underline (`block h-[2px] w-8 bg-teal-600`, print-crisp); minimal: wide letter-spaced `text-[1.5cqw] font-semibold uppercase tracking-[0.16em] text-slate-800`. Separator.jsx — classic: crisp `border-b-[1.5px] border-black`; modern: subtle `border-b border-slate-200` (the teal accent lives in the heading); minimal: thin `border-b border-slate-300`.
	• **ATS-safe inline skills (Task 3.3):** Skills.jsx dropped the Phase 2 modern pill-badge rendering entirely — all 3 templates now render crisp inline `Category: skill1, skill2, skill3` rows with zero pill boxes or badge containers that could break ATS text parsing, using template-matched font families (classic serif / Inter). NameOfCategory.jsx renders the bold `Category:` label (colon tightened from ` :`) in the matching template font.
	• **TemplateSwitcher (Task 3.4):** pill labels/tooltips updated to **Classic Serif** ("Centered Garamond serif · bold black rules · education-first"), **Modern Teal** ("Inter sans · teal accent bar · experience-first"), and **Executive Minimal** ("Editorial serif name + Inter body · airy 1px rules"), each pill now carrying a subtle color-dot indicator (slate-900 with white ring / teal-500 / slate-400).
	• **Verification:** `npm run build` passes with zero errors (exit code 0, built in ~0.6s); the only advisory remains the pre-existing >500 kB chunk-size note. A targeted ESLint sweep over all 7 touched JSX files confirmed zero new findings — the 6 reported problems are all the repo-wide pre-existing `'React' is defined but never used` convention pattern (Header.jsx is fully clean since it references `React.Fragment`). The new `:is()`-based CSS scoping compiles cleanly through Tailwind v4/lightningcss.

[2026-12-17] - Frontend: Flatten Resume Builder Sections into Single-Column Field Order, Fix Full-Width Input Wrappers & Scope the Unsaved-Changes Save Prompt to Builder Exits Only

• Files Deleted:
	• None
• Files Created:
	• None
• Files Modified:
	• src/components/Create_Resume/FormEntry/FEComponents/OutletComps/PersonalDetails.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/OutletComps/Education.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/OutletComps/ProfessionalExperience.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/OutletComps/Projects.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/OutletComps/PositionsOfResponsibility.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/OutletComps/AchievementsAndCertifications.jsx
	• src/components/Create_Resume/FormElements/EntryFields/TextEntry.jsx
	• src/components/Create_Resume/FormElements/EntryFields/TagInput.jsx
	• src/components/Create_Resume/FormElements/EntryFields/TagInputNoLimit.jsx
	• src/components/Create_Resume/CreateResume.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/Stepper/Stepper.jsx
• Changes Made:
	• **Single-column field reorder (Task 1):** eliminated the scrambled multi-block field order caused by every section splitting fields across two stacked `FormDiv` "columns" inside the 50/50 builder pane (right-column fields used to render below ALL left-column fields). Each card now renders ONE `FormDiv` per item following the clean TechnicalSkills/AchievementsAndCertifications single-column slate-glass pattern, with `TextEntryContainer` wrappers and their imports removed from the five rewritten OutletComps: **PersonalDetails** — single `FormDiv` with 13 `FormSubDiv` rows in order First name → Last name → Role → Organisation → Phone → Alt. Phone → Email → City → State → Country → Postal Code → Github Link → LinkedIn; **Education** — Organisation → Degree → Board (FormSubSubDiv label + SuggestionEntry hint) → Start Date → IsCurrentCheckerButton → End Date (disabled when current) → CGPA (FormSubSubDiv label + SuggestionEntry hint); **ProfessionalExperience** — Job Title → Employer → City → State → Start Date → IsCurrentCheckerButton → End Date, followed by `DescriptionContainer` (label row + GarudFieldButton + TextAreaEntry `childclassName='h-30'`); **Projects** — Project Title → Start Date → IsCurrentCheckerButton (`value='I am Currently working on this project'`) → End Date, then `DescriptionContainer` and the Skill Stack `TagInput` `FormSubDiv` — the project textarea now uses `childclassName='h-30'` (was `className='h-30'`, which previously landed on the wrapper div instead of the textarea) matching every other section; **PositionsOfResponsibility** — Position → Organisation → Start Date → IsCurrentCheckerButton → End Date, then `DescriptionContainer`. `AchievementsAndCertifications` keeps its existing single-column order (achtitle → achdesc) and its `AddNewButton` label typo was fixed from 'Add New Tech Stack →' to 'Add New Achievement →'. All validation objects, Controller/register wiring, `useWatch`/`useFieldArray` side-effects, `key={`${field.id}-…`}` props and Add/Remove buttons were preserved verbatim; `IsCurrentCheckerButton` now sits in its own full-width `FormSubDiv` row directly above End Date instead of a nested grouped wrapper.
	• **Full-width input wrappers (Task 2):** `TextEntry.jsx` outer wrapper upgraded from `'flex flex-col '` to `'w-full flex flex-col ' + (props.className || "")` so every text input stretches cleanly across the full column width. `TagInput.jsx` and `TagInputNoLimit.jsx` now wrap the horizontal chip row (`w-full min-h-12.5 … flex flex-nowrap overflow-x-auto no-scrollbar`) AND `<FormError />` inside a new parent `<div className="w-full flex flex-col gap-1">`, so validation errors render cleanly BELOW the tag box instead of being squeezed inside the nowrap horizontal flex row; chip rendering, 5-tag cap toast, paste handling and inline input behavior are untouched.
	• **Route-exit-only save prompt (Task 3):** `CreateResume.jsx` `useBlocker` no longer fires on internal step-to-step navigation — a new `isResumeBuilderPath()` helper (matches `/create_resume` and `/create-resume` prefixes) short-circuits the blocker to `false` when BOTH `currentLocation.pathname` and `nextLocation.pathname` are inside the Resume Builder, so `Next ->`, `<- Prev`, keyboard ArrowLeft/ArrowRight stepping and view_form jumps never pop the SweetAlert2 "Unsaved Changes" modal again. The modal (Save / Don't save / Stay with `blocker.proceed()` / `blocker.reset()`) still guards genuine exits to external routes (e.g. `/`, `/karman-o-meter`), and the `window.addEventListener('beforeunload', …)` tab-close/refresh warning (`if (!isDirty) return; e.preventDefault(); e.returnValue = ''`) is kept fully intact. `Stepper.jsx` now silently preserves progress across steps: `liveData` was added to its `DataContext` destructure and both `handleNext` (after step validation passes, before `navigate`) and `handlePrev` write `localStorage.setItem('vyapardock_resume_cache', JSON.stringify(liveData))` whenever `methods.formState.isDirty` is true — so refreshing or resuming mid-builder restores the latest step data without any popup.
	• **Verification:** `npm run build` passes with zero errors (✓ built in ~0.6s, 185 modules transformed); the only advisory remains the pre-existing >500 kB chunk-size note. A field-order sweep (`Select-String` over all 7 OutletComps) confirms exactly one `FormDiv` per section, zero remaining `TextEntryContainer` references, and the exact target field sequence in PersonalDetails, Education, ProfessionalExperience, Projects and PositionsOfResponsibility.

[2026-12-17] - Frontend: Align completeFormValidation Ghost-Entry Checks with Field-Level Rules (Optional studyboard, isCurrent cgpa/endDate) & Clarify Final-Submit Error Dialog Copy

• Files Deleted:
	• None
• Files Created:
	• None
• Files Modified:
	• src/components/Create_Resume/CreateResume.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/Stepper/Stepper.jsx
• Changes Made:
	• **completeFormValidation ghost-entry audit (Task 1):** the manual deep-content array scan in CreateResume.jsx used to reject valid submissions by flagging 'Education' (and other pages) for fields that are optional or conditionally required at the Controller level. Fixes: (1) **education** — `isStudyBoardBlank` removed entirely from the blank check (Education.jsx marks `studyboard` optional: "Allowed optional because bachelors degree wont need a board"), `endDate` is now only flagged via `isEndDateRequiredAndBlank = !item.isCurrent && item.endDate !== 'Present' && (blank)` and CGPA only via `isCgpaRequiredAndBlank = !item.isCurrent && (blank)` — matching Education.jsx where the isCurrent effect auto-stores endDate "Present" and the `required`/`pattern` rules for endDate-adjacent CGPA are disabled while current; (2) **experiences / projects / responsibilities** — each `isEndDateBlank` (and projects' `isEndDateBlank`) is now gated on `!item.isCurrent && item.endDate !== 'Present'`, mirroring the `required: !isCurrentJob ? "… is required" : false` Controller rules, so current roles/projects/positions no longer falsely trigger brokenPages; (3) audited and intentionally unchanged: `jobstate`/`jobcity` remain required checks (ProfessionalExperience.jsx marks both `required`), and technicalskills (category + skillList) and achievementsandcertifications (achtitle + achdesc) deep checks already match their unconditionally-required field rules.
	• **Final-submit dialog copy (Task 2):** Stepper.jsx `handleFinalSubmit` keeps the playful "You think you smart, huh?" SweetAlert2 for genuinely broken pages, but the guidance line now reads `Please complete all required fields on: ${formValid.join(', ')}.` (was "Please fix errors on these pages: …") before redirecting to the first incomplete page.
	• **Verification:** `npm run build` passes with zero errors (✓ 185 modules transformed, built in ~0.65s); the only advisory remains the pre-existing >500 kB chunk-size note.

[2026-12-17] - Frontend: Upgrade /create_resume/view_form into a Centered A4 Document Viewer with Top Action Bar (Unclipped Scroll, True Paper Proportions, No LiveScore)

• Files Deleted:
	• None
• Files Created:
	• None
• Files Modified:
	• src/components/Create_Resume/CreateResume.jsx
	• src/components/Create_Resume/FormEntry/FormEntry.jsx
	• src/components/Create_Resume/PagePreview/PageComponent/Page.jsx
• Changes Made:
	• **Unconstrained document scroll (Task 1.1):** the `create-resume-shell` outer div in CreateResume.jsx now switches its height/overflow classes conditionally on `isViewForm` — on `/view_form` the shell is `min-h-screen w-full flex flex-col … overflow-y-auto` (the viewport lock `lg:min-h-0 lg:h-[calc(100vh-5rem)] lg:overflow-hidden` is NOT applied), so the resume sheet scrolls naturally like a real document instead of being clipped top/bottom; all other `/create_resume/*` builder routes keep the original viewport-locked 50/50 workspace classes 100% untouched.
	• **Sleek no-print Top Action Bar (Task 1.1):** the old lone `<TemplateSwitcher />` header block on `/view_form` was replaced with a centered `no-print w-full max-w-[820px] mx-auto px-4 pt-4 pb-2 flex flex-wrap items-center justify-between gap-3` bar containing — left: a `← Edit Form Data` ghost pill button navigating to `/create_resume/personal_details`; center: `<TemplateSwitcher />`; right: a teal primary `Save PDF ↓` pill button wired to `downloadResume()` (which already routes straight to `triggerPrint()` on view_form). The bar carries `no-print`, so the 194mm vector export is unaffected.
	• **True A4 paper proportions (Task 1.2):** FormEntry.jsx now early-returns a pure document-viewer branch when the pathname ends with `/view_form` — no `LiveScore` ("Resume Progress: 100.00%" is redundant past the 100% validation gate), no amber [VERIFY] pill, no bottom `<Stepper />` (its EditData/PrintPDF roles are replaced by the action bar), and no dark glass card border; `<Outlet />` (the `view_form` route's `<Page />`) renders inside a centered `w-full max-w-[794px] mx-auto my-4 px-2 sm:px-0` A4 column, removing the previous half-width (`lg:w-1/2` + `lg:w-full!`) distortion. The `form-shell` / `form-body` class names are retained on the viewer wrappers so the `@media print` flattening rules in src/index.css still apply. Page.jsx reads `useLocation()` and, on `/view_form`, styles the sheet as an authentic crisp white A4 paper — `@container papertoprint w-full min-h-[1123px] bg-white text-black shadow-[0_20px_60px_rgba(0,0,0,0.55)] rounded-sm p-8 sm:p-10 overflow-visible flex flex-col` (794px × 1123px @96dpi, zero internal scrollbars, Header-to-Achievements in one continuous document) — while builder-route previews keep the original inset `min-h-[80%] overflow-y-scroll p-5` styling verbatim.
	• **Verification:** `npm run build` passes with zero errors (✓ 185 modules transformed, built in ~0.65s); the only advisory remains the pre-existing >500 kB chunk-size note. The `@media print` 194mm A4 vector export pipeline (`@page`, `.papertoprint` width locks, `.no-print` chrome hiding) and the side-by-side 50/50 editor layout for all non-view_form routes are 100% unchanged.

[2026-12-17] - Frontend: Fix A4 Print Scaling — Zero-Margin @page + Edge-to-Edge 210mm Full-Bleed .papertoprint Export

• Files Deleted:
	• None
• Files Created:
	• None
• Files Modified:
	• src/index.css
	• src/components/Create_Resume/FormEntry/FormEntry.jsx
• Changes Made:
	• **Zero-margin @page (Task 1):** `@page` in src/index.css switched from `margin: 8mm` to `margin: 0mm` — the old 8mm page margin combined with the hardcoded 194mm sheet width (and leftover wrapper padding) made Chromium's print engine trigger shrink-to-fit auto-scaling, centering a miniaturized resume inside the A4 sheet instead of filling it.
	• **Full-bleed .papertoprint (Task 1):** the `@media print` `.papertoprint` rule now fills the exact full A4 sheet edge-to-edge — `width/min-width/max-width: 210mm`, `min-height: 297mm`, `margin: 0`, `padding: 12mm 14mm` (internal page margins replace the old @page margin), plus `border-radius: 0` — with `container-type: inline-size` kept so every internal `cqw` container-query unit resolves at full 100% scale for crisp, full-scale selectable vector typography (ATS/OCR-safe).
	• **Wrapper padding/max-width resets (Task 1):** `FormEntry.jsx`'s /view_form A4 column div gained the `view-form-a4-wrap` class, and a new `@media print .view-form-a4-wrap { max-width: none; width: 100%; margin: 0; padding: 0; display: block }` rule strips its on-screen `max-w-[794px] / mx-auto / my-4 / px-2 sm:px-0` constraints in print; `.resume-content-row`'s print reset was extended with `padding: 0; margin: 0; max-width: none` to kill the leftover `px-4 sm:px-6 pt-2 pb-4 max-w-[1600px]` insets that also fed the shrink-to-fit scaler. On-screen styling (centered 794px A4 document viewer, 50/50 builder layout) is 100% unchanged — every reset is print-only.
	• **Verification:** `npm run build` passes with exit code 0 (✓ 185 modules transformed, built in ~0.55s); the only advisory remains the pre-existing >500 kB chunk-size note.

[2026-12-17] - Frontend: Pre-Production Polish — 10mm-Margin Print Default, Garud 🦅 Pre-Print Tip Dialog & /view_form Karman Re-Audit Button

• Files Deleted:
	• None
• Files Created:
	• None
• Files Modified:
	• src/index.css
	• src/components/Create_Resume/CreateResume.jsx
• Changes Made:
	• **Print scale default (Task 1):** `@page` in src/index.css moved to `size: A4 portrait; margin: 10mm`, and the `@media print .papertoprint` rule switched from hardcoded 210mm/297mm full-bleed locks to a fluid fill of the @page content box — `width: 100%; min-width: 0; max-width: none; min-height: 277mm` (297mm − 2×10mm, so the sheet never forces a blank second page) `padding: 2mm` (hairline bleed protection) — with `container-type: inline-size`, white/black colors, zero shadow/radius, `zoom: 1` and print-color-adjust all retained. Browsers now default to 100% scale automatically with zero shrink-to-fit triggers, and every internal `cqw` unit still resolves at full container scale for crisp selectable vector type (ATS/OCR-safe). The `.view-form-a4-wrap` / `.resume-content-row` print resets and all on-screen styling are untouched.
	• **Garud 🦅 pre-print tip (Task 1):** new `showGarudPrintTip()` in CreateResume.jsx — a dark-themed SweetAlert2 (house `bg-moonwalker` popup + Freeman/Braah_One classes, `icon: 'info'`) titled "🦅 Print Tip from Garud" reading "In the print dialog, choose 'Save as PDF' and ensure Scale is set to 100% (Default) for crisp A4 margins." with a bold **"Print / Save PDF →"** confirm button (plus Cancel) that immediately fires `triggerPrint()` (the native vector print pipeline) on confirmation. `downloadResume()` now surfaces the tip instead of auto-printing: on builder routes it still hops to `/create_resume/view_form` first (preserving the exactly-one-clean-`.papertoprint`-sheet guarantee) and shows the tip after the 500ms remount; on view_form it shows the tip immediately.
	• **Karman re-audit action (Task 2):** new `reAuditInKarman()` handler toasts "Upload your newly saved PDF to verify your updated Karman score!" and navigates to `/karman-o-meter`; a sleek secondary `🎯 Re-Audit in Karman-o-meter` ghost pill button was added to the /view_form Top Action Bar's right cluster (grouped with the primary teal `Save PDF ↓` in a `flex flex-wrap items-center justify-end gap-3` div so the left Edit / center TemplateSwitcher / right actions balance is preserved). The bar is already `no-print`, keeping the bar and both buttons out of the PDF export.
	• **Verification:** `npm run build` passes with exit code 0 (✓ 185 modules transformed, built in ~0.76s); the only advisory remains the pre-existing >500 kB chunk-size note.

[2026-12-17] - Frontend: Final Print Polish — Two-Row /view_form Toolbar, SweetAlert2 Print-Watermark Kill & Zero-Header Zero-Margin A4 Export

• Files Deleted:
	• None
• Files Created:
	• None
• Files Modified:
	• src/index.css
	• src/components/Create_Resume/CreateResume.jsx
• Changes Made:
	• **Two-row Top Action Bar (Task 1):** the /view_form `no-print` toolbar in CreateResume.jsx was restructured into two clean rows inside `w-full max-w-[794px] mx-auto px-2 sm:px-0 pt-4 pb-2 flex flex-col gap-3` (now width-matched to the 794px A4 sheet column instead of 820px) — Row 1 (`flex flex-wrap items-center justify-between gap-2`): `← Edit Form Data` on the left with `🎯 Re-Audit in Karman-o-meter` + `Save PDF ↓` grouped in a `flex flex-wrap items-center justify-end gap-2` right cluster; Row 2 (`flex items-center justify-center`): `<TemplateSwitcher />` centered on its own dedicated row. All button handlers/styles are unchanged; the bar remains `no-print`.
	• **SweetAlert2 print watermark eliminated (Task 2):** the `@media print` chrome-hiding rule in src/index.css now also targets `.swal2-container` (`.no-print, .Toastify, .swal2-container { display: none !important; }`), so a SweetAlert2 backdrop/modal can never appear in a printed PDF; and `showGarudPrintTip()` in CreateResume.jsx now captures the full Swal `result` and, on `result.isConfirmed`, awaits a 150ms delay (`await new Promise((r) => setTimeout(r, 150))`) so the modal DOM fully unmounts before `triggerPrint()`/`window.print()` fires — belt-and-braces with the CSS rule.
	• **Zero browser running headers/footers (Task 3):** `@page` moved back to `size: A4 portrait; margin: 0mm` so Chrome/Edge/Safari render no date/time, URL or `1/2` page-number text in the page corners, and the physical page margin was moved onto the sheet — `@media print .papertoprint` now uses `width: 100%; min-width: 0; max-width: none; padding: 10mm 12mm; box-sizing: border-box; min-height: 297mm` (full-page border-box), giving every printed page clean 10mm/12mm white margins at 100% scale with zero shrink-to-fit triggers. `container-type: inline-size` and all vector/ATS-safe text rendering are retained; on-screen styling is untouched.
	• **Verification:** `npm run build` passes with exit code 0 (✓ 185 modules transformed, built in ~0.66s); the only advisory remains the pre-existing >500 kB chunk-size note.

[2026-12-17] - Frontend: Closed-Loop Re-Audit Flow — Unified Centered /view_form Toolbar, Live-Draft Serialization & Old-JD / New-JD Karman Re-Audit

• Files Deleted:
	• None
• Files Created:
	• src/components/Create_Resume/utils/serializeResume.js
• Files Modified:
	• src/components/Create_Resume/CreateResume.jsx
	• src/components/Karman_o_meter/ROMContext.jsx
	• src/components/Karman_o_meter/KarmanOMeter.jsx
	• src/components/Karman_o_meter/ROMComps/NotSubmitted.jsx
	• src/components/Karman_o_meter/ROMComps/InputFields/FileEntry.jsx
	• src/components/Karman_o_meter/ROMComps/InputFields/TextAreaEntry.jsx
	• src/App.jsx
	• CHANGELOG.md (also restored two Verification bullets that had been orphaned at the file tail by earlier appends — the "Fix A4 Print Scaling" (~0.55s) and "Pre-Production Polish" (~0.76s) entries — back into their own entries)
• Changes Made:
	• **Unified centered toolbar (Task 1):** the /view_form two-row `no-print` action bar in CreateResume.jsx was tightened to `flex flex-col gap-2.5` — Row 1 is now a single unified centered row (`flex flex-wrap items-center justify-center gap-3 w-full`) holding `← Edit Form Data`, `🎯 Re-Audit in Karman-o-meter` and `Save PDF ↓` as equal-height `inline-flex h-10 items-center … px-4` pills (the wide dead gap between Edit and Re-Audit is gone); Row 2 keeps `<TemplateSwitcher />` centered (`flex items-center justify-center w-full`) directly below with tight spacing.
	• **serializeResume.js (Task 2.1):** new `src/components/Create_Resume/utils/serializeResume.js` exporting `serializeResumeToText(liveData)` — converts the live 19-key react-hook-form state into clean structured plain text (UPPERCASE name header, role · organisation, contact/location/link lines, then EDUCATION → PROFESSIONAL EXPERIENCE → PROJECTS → TECHNICAL SKILLS → POSITIONS OF RESPONSIBILITY → ACHIEVEMENTS sections with `• title — detail` bullets, `startDate – endDate` ranges and `- ` description bullets), stripping every Garud `[VERIFY]`/`(VERIFY)` marker, collapsing whitespace, and defensively handling undefined/blank input.
	• **Re-Audit handler (Task 2.2):** `reAuditInKarman()` in CreateResume.jsx now serializes the live CV, resolves the previous JD from `aiDraftMeta.jobDescription` or the stored `karman_results` payload (`job_description`/`jobDescription` both tolerated), and opens a dark-themed Swal ("Re-Audit Your Enhanced CV"): **Option 1 "Use Previous JD (Instant Score)"** (shown only when a previous JD exists) toasts "Auditing your updated CV against the previous JD...", POSTs `FormData { resume_text, job_description, scoring_method }` to `${API_BASE_URL}/analyse`, normalizes the response via `normalizeDiagnostic`, persists it with `persistResults` (sessionStorage `karman_results`) and navigates straight to `/karman-o-meter/results`; **Option 2 "Enter a New JD"** navigates to `/karman-o-meter` with router state `{ prebuiltResumeText, prebuiltLabel: '<first>_<last>_LiveDraft.txt', focusJd: true }`; with no previous JD the dialog degrades gracefully to New-JD-only.
	• **Karman pre-load & JD focus (Task 2.3):** `ROMContext.jsx` gained `normalizePrebuiltResume(routerState)`; `App.jsx`'s `KarmanRouteProvider` now seeds `prebuiltResume` ({text,label}|null) + `setPrebuiltResume` into the context from `location.state`; `FileEntry.jsx` renders a sleek teal active card ("🦅 Loaded from Resume Builder: <label>" with Live-text-draft/Ready badges and a "Switch to PDF Upload" button that clears the handoff back to the dropzone) whenever a prebuilt draft is active and no file is chosen; `TextAreaEntry.jsx` auto-focuses its textarea via a `useEffect` on the new `autoFocus` prop; `NotSubmitted.jsx` passes `autoFocus={!!location.state?.focusJd}`, skips its stale-results auto-redirect on re-audit entries (`isReAuditEntry` guard), and swaps the helper hint to "Live CV draft from the Resume Builder loaded…"; `KarmanOMeter.analyseResume` now accepts **either** source — it sends `resume_file` when a PDF is set, otherwise `resume_text: prebuiltResume.text` — with an updated no-source alert.
	• **Backend contract (user-approved extension, VyaparDock_Backend commit e6437ad, pushed to main):** `POST /analyse` (+ both aliases) now accepts an optional `resume_text: str | None = Form(None)` used when no PDF `resume_file` is uploaded (PDF wins when both are present; missing both → 400 guidance detail). Fully backward-compatible — `pipeline/test.py` and `test_api.py` both pass with exit 0, plus 6 ad-hoc probes (resume_text-only 200 with echoed `extracted_resume_text`, alias route, no-source 400, blank-text 400, short-JD 400, PDF-over-text precedence).
	• **Verification:** frontend `npm run build` passes with exit code 0 (✓ 186 modules transformed — the new `serializeResume.js` included, built in ~1.27s); the only advisory remains the pre-existing >500 kB chunk-size note. A Node ESM smoke test of `serializeResumeToText` confirmed correct section ordering, `[VERIFY]` stripping and safe empty-input handling.

[2026-12-17] - Frontend: v1.0 RELEASE (Phase 0 Complete) — Exact-Ratio What-If Simulator, Bounded Garud Refinement, Refresh-Safe Re-Audit Handoff, Privacy Notice & Unified Branding

• Files Deleted:
	• None
• Files Created:
	• None
• Files Modified:
	• src/components/Karman_o_meter/KarmanResultsPage.jsx
	• src/components/Karman_o_meter/ROMContext.jsx
	• src/components/Karman_o_meter/KarmanOMeter.jsx
	• src/components/Karman_o_meter/ROMComps/NotSubmitted.jsx
	• src/components/Karman_o_meter/ROMComps/InputFields/FileEntry.jsx
	• src/components/Create_Resume/CreateResume.jsx
	• src/components/Create_Resume/FormEntry/FEComponents/AICopilotBar.jsx
	• src/App.jsx
	• index.html
	• CHANGELOG.md
• Changes Made:
	• **Task 1 — Exact coverage formula in the What-If simulator (KarmanResultsPage.jsx):** the static "add up to 2 missing skills" nudge (`Math.round(scores.coverage) + Math.round((addCount / totalJd) * 100)`) was replaced with an interactive toggle simulator mirroring the backend's exact coverage weighting (`pipeline/step3_scorer.py::_coverage_score` — the matched share of required JD skill terms): every missing skill renders as a toggle pill (`toggledSkills` Set state, declared before the early redirect return for rules-of-hooks), and `simulatedCoverage = Math.min(100, Math.round((matchedCount / totalRequired) * 100))` where `totalSkills = matched_skills.length + missing_skills.length`, `totalKeywords = matched_keywords.length + missing_keywords.length` (defined per spec but intentionally excluded from the denominator — keywords are NOT part of the backend coverage weighting), `totalRequired = totalSkills`, and `matchedCount = matched_skills.length + toggledCount`. The readout shows "Simulated JD Coverage: X% (up from Y% — N of M missing skills toggled on)". No more arbitrary per-pill bumps.
	• **Task 2 — Bounded refinement stop rule in Garud (AICopilotBar.jsx):** new `MAX_GARUD_ROUNDS = 5`; `roundsReached = version >= MAX_GARUD_ROUNDS` hard-stops refinement — `handleRefine` returns early (no API call), and the instruction input, ✨ Refine button and quick chips are all disabled at the cap (input placeholder flips to "Refinement rounds complete — approve & finalize or edit fields directly."). At the cap the popover displays the exact message "✓ Draft converged (5/5 refinement rounds reached). Approve & Finalize or edit fields directly."; between rounds 3–4 a gentle diminishing-returns nudge appears: "💡 Tip: Your CV is well-aligned—review [VERIFY] items and click Approve & Finalize." Approve & Finalize / Undo remain available at all times.
	• **Task 3 — Guaranteed fresh live-CV Re-Audit handoff (CreateResume.jsx, ROMContext.jsx, App.jsx, NotSubmitted.jsx, FileEntry.jsx, KarmanOMeter.jsx):** `reAuditInKarman()` now serializes the LATEST live form state via `methods.getValues()` (never a stale `watch()` snapshot; `[VERIFY]` tags stripped inside `serializeResumeToText`) and derives `prebuiltLabel` from that same fresh snapshot. The "Enter a New JD" branch additionally persists `{text, label}` to sessionStorage under the new `vyapardock_prebuilt_resume` key via new `ROMContext` helpers (`PREBUILT_RESUME_STORAGE_KEY`, `storePrebuiltResume`, `readStoredPrebuiltResume`, `clearStoredPrebuiltResume`), and `App.jsx`'s `KarmanRouteProvider` seeds `prebuiltResume` with `normalizePrebuiltResume(location.state) ?? readStoredPrebuiltResume()` — so a refresh of /karman-o-meter keeps the newly built CV loaded (FileEntry active card + `resume_text` analysis path) until the user explicitly clicks "Switch to PDF Upload" (now clears context AND storage) or completes an analysis (`KarmanOMeter.analyseResume` and the builder's Instant-Score success path both call `clearStoredPrebuiltResume()`). NotSubmitted's stale-results redirect guard (`isReAuditEntry`) also honors the storage-restored draft. The "Use Previous JD (Instant Score)" path still POSTs the freshly serialized `resume_text` to `/analyse` and navigates straight to /karman-o-meter/results with updated scores.
	• **Task 4 — Privacy notice & unified branding:** a clean one-line assurance now renders below the upload/form card on `NotSubmitted.jsx` and below the bottom action bar on `KarmanResultsPage.jsx`: "🔒 Privacy First: Your resume is processed ephemerally in memory and is never stored on our servers." `index.html`'s `<title>` upgraded from bare "VyaparDock" to "VyaparDock — AI Resume Audit & Builder" (written as `&amp;` for HTML validity; renders identically). `buttons/Footerbutton.jsx` was inspected — it is a generic link button used by `Home/Ender.jsx` with no brand text, so no change was needed there.
	• **Task 5 — Security audit (read-only) & verification:** `git log -S "nvapi-"` run in both repos — **backend: 0 commits**; **frontend: 1 commit (8db73fc)** whose only hit is the literal placeholder `NVIDIA_API_KEY=nvapi-...` inside the tracked `prompt.txt` planning document (documentation text, not a credential). A real-key pattern scan (`nvapi-` followed by ≥16 key characters) across ALL revisions of both repos (42 frontend + 25 backend commits) returned **0 hits**, and the backend `.env` is git-ignored/untracked (only the empty-key `.env.example` is committed). **Verdict: zero NVIDIA_API_KEY secrets exist in any commit.** Optional pre-publication hygiene (not applied, read-only audit): consider untracking `prompt.txt` or scrubbing its placeholder line. `npm run build` passes with exit code 0 (✓ 186 modules transformed, built in ~4.2s); the only advisory remains the pre-existing >500 kB chunk-size note.

[2026-12-17] - Docs: Recruiter-Ready README.md Rewrite & ROADMAP.md Added to the Frontend Repo

• Files Deleted:
	• None
• Files Created:
	• ROADMAP.md (v1.0 → v2.0 product roadmap, promoted from the workspace-root roadmap.md into the VyaparDock repo so the README can link it)
• Files Modified:
	• README.md
	• CHANGELOG.md
• Changes Made:
	• Replaced the default Vite/React template README with a full product README: hero header + closed-loop tagline (Audit → Grounded AI Tailoring → Vector ATS Export → Instant Re-Audit), live demo (https://vyapar-dock.vercel.app) and backend health (https://vyapardock-backend.onrender.com, GET /health + /docs) links, and shields.io tech badges (React 19, Vite, Tailwind CSS v4, FastAPI, Python 3.12, NVIDIA NIM, Vercel, Render).
	• Documented the three core feature pillars with code-verified details: 🎯 Karman-o-meter (dual Cosine Similarity + JD Coverage scoring from step3_scorer.py, 4-stage PyMuPDF/pdfplumber extraction fallback from step1_pdfExtractor.py, clause-boundary protection + n-gram subsumption + POS-filtered keyword gaps from step4_keywordGap.py, What-If simulator), 🦅 Garud — The VyaparBot (qwen/qwen4-35b-a3b with automatic google/gemma-3-12b-it fallback per step6_resumeGenerator.py + .env.example, 19-key schema sanitizer, bounded 5-round refinement per MAX_GARUD_ROUNDS in AICopilotBar.jsx, [VERIFY] anti-hallucination tags), and 📄 Multi-Template ATS Builder (viewport-locked react-hook-form studio with reset()/watch(), Classic Serif / Modern Teal / Executive Minimal templates per TemplateSwitcher.jsx, native window.print() vector A4 export, zero-upload Old-JD / New-JD re-audit via utils/serializeResume.js).
	• Added a clean ASCII system architecture diagram (Frontend/Vercel → REST API/Render → NLP & LLM Pipeline → NVIDIA NIM external inference) and an accurate annotated repository tree covering both VyaparDock/ and VyaparDock_Backend/ modules.
	• Added step-by-step local setup for both apps (vyapardock_env venv, .env.example → .env, NLTK data download, uvicorn main:app --reload; npm install / npm run dev) plus the automated test commands (.\\vyapardock_env\\Scripts\\python.exe pipeline/test.py and test_api.py; npm run build / npm run lint).
	• Added the Product Validation & Roadmap section (26-response NIT Warangal survey behind v1.0 priorities, links to CHANGELOG.md and ROADMAP.md, and the upcoming v2.0 modules: Living Career Vault, Sandhaan Adzuna live job search, Scam/Legit Job Detection).
	• Verified: every endpoint, model ID, file path and version quoted in the README was checked against main.py, pipeline/step1–step6, render.yaml, .env.example, requirements.txt, src/config.js, TemplateSwitcher.jsx and AICopilotBar.jsx; no code was modified, so no build re-run was required.
