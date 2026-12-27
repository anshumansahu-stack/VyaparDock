# 🦅 VyaparDock — AI-Powered Resume Diagnostic & Tailoring Platform

**Audit → Grounded AI Tailoring → Vector ATS Export → Instant Re-Audit.**
VyaparDock is a closed-loop career platform: upload a resume PDF against a target job description, get a deterministic dual-score NLP diagnostic (**Karman-o-meter**), let the grounded AI copilot (**Garud — The VyaparBot**) tailor your bullets to that exact JD, export a true vector-text A4 PDF through 3 ATS-friendly templates, then re-audit the freshly built CV against the *old or a new* JD in one click — zero re-upload.

| | |
|---|---|
| 🚀 **Live Demo** | [https://vyapar-dock.vercel.app](https://vyapar-dock.vercel.app) |
| 🩺 **Backend Health / API Docs** | [https://vyapardock-backend.onrender.com](https://vyapardock-backend.onrender.com) — `GET /health` · interactive docs at `/docs` |
| 🎬 **Demo Video** | [Demo Video — Coming Soon / Add Link] |

> 📸 **Hero preview slot:** *(drop the product screenshot / walkthrough GIF in right here — e.g. commit it as `docs/hero-preview.gif` and reference it with a standard `![VyaparDock walkthrough](./docs/hero-preview.gif)` image tag — once recorded. The slot is intentionally empty until then.)*

![React](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-latest-009688?style=flat&logo=fastapi&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat&logo=python&logoColor=white)
![NVIDIA NIM](https://img.shields.io/badge/NVIDIA_NIM-Qwen_35B-76B900?style=flat&logo=nvidia&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?style=flat&logo=vercel&logoColor=white)
![Render](https://img.shields.io/badge/Deployed_on-Render-46E3B7?style=flat&logo=render&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

> 🔒 **Privacy:** stateless audits never persist your uploaded resume file (it is parsed in memory only), while anything you explicitly save — Vault profile, saved resumes/JDs/jobs, cover letters — is stored in MongoDB Atlas under your Google account and is fully deletable by you. See [Privacy & Data Handling](#-privacy--data-handling) for the exact truth.

---

## ✨ Core Features (The Closed-Loop Workflow)

### 🎯 Karman-o-meter — NLP Resume-to-JD Audit

Deterministic, reproducible diagnostics — no LLM involved in scoring.

- **Dual scoring, two lenses:** a **Cosine Similarity** score (TF-IDF weighted skill-overlap between resume and JD, via `scikit-learn`) and a **JD Coverage** score (the matched share of required JD skill terms from a curated `skill_terms.json` taxonomy). The results page renders both on an animated dual-tone SVG gauge with a live toggle.
- **Multi-stage PDF extraction fallback** (`pipeline/step1_pdfExtractor.py`): layout-aware **PyMuPDF** → plain PyMuPDF reading-order text → layout-aware **pdfplumber** character boxes → plain pdfplumber `extract_text()`. The first output surviving NFKC normalization with ≥30 alphanumeric characters wins — resilient against browser-generated Skia/Chrome CID-font PDFs. Structural failures (encrypted/corrupted/zero-page) abort early; image-only scans are reported honestly (no silent OCR).
- **Clause-boundary protection & n-gram subsumption pruning** (`step3_scorer.py` / `step4_keywordGap.py`): multi-word skill phrases are matched without splitting across clause boundaries, and shorter n-grams fully subsumed by a longer approved skill phrase are pruned so scores aren't double-counted.
- **POS-filtered keyword gap extraction:** non-skill JD terms are ranked with TF-IDF after NLTK part-of-speech filtering and boilerplate stripping, producing clean `matched_skills` / `missing_skills` / `matched_keywords` / `missing_keywords` payload lists.
- **What-If simulator:** every missing skill is a toggle pill that recomputes the coverage score with the *exact* backend formula — no arbitrary bumps.

### 🦅 Garud — The VyaparBot (Grounded AI Copilot)

`pipeline/step6_resumeGenerator.py` · `POST /generate-resume-draft` · multi-provider AI cascade.

- **Strict-JSON structuring via the Garud multi-provider cascade:** the raw `extracted_resume_text` returned by `/analyse` plus the target JD are sent to the configured NVIDIA NIM model — **`qwen/qwen4-35b-a3b`** by default (overridable via `NVIDIA_RESUME_MODEL`, with automatic retry on **`google/gemma-3-12b-it`** via `NVIDIA_FALLBACK_MODEL` on upstream errors) — through the OpenAI-compatible chat completions API at `temperature=0.2`. When the NVIDIA gateway is exhausted, Garud cascades through every key-configured secondary provider (**OpenRouter → Groq → Gemini**, default Gemini model `gemini-2.0-flash`) with progressive 20s → 35s → 45s timeouts and jittered backoff, ending at the deterministic local fallback (never a dead-end).
- **Schema sanitizer:** a deterministic Python post-processor guarantees the model output matches the frontend form schema *exactly* — all 20 top-level keys (Milestone 1 added the optional `organisationalEmail`), exact casing, zero `null`s, normalized dates, `\n– ` bullet separators, capped skill stacks, non-empty `skillList` arrays.
- **Grounded tailoring:** every personal fact (employers, degrees, GPA, dates) must come from the uploaded resume — the model is forbidden from inventing experience. Experience bullets are rewritten with strong action verbs and measurable impact aligned to the JD.
- **Bounded iterative refinement:** "Tell Garud what to refine" (plus 3 quick chips) applies surgical refinement instructions; a hard stop at **5 rounds** (`MAX_GARUD_ROUNDS`) prevents endless churn, with a Draft `v{N}` version stack and one-click Undo.
- **Anti-hallucination `[VERIFY]` tags:** unverified skill suggestions land in a `Suggested Skills [VERIFY]` category and any inferred claim is tagged `[VERIFY]`. A live amber counter on the builder and the Garud FAB tracks them; **Approve & Finalize** recursively strips all markers only after explicit user review.
- **Unified floating Garud dock (Milestone 2):** the SAME 🦅 floating button + drawer serves every AI surface — `/edit_resume` (builder copilot), `/quick_craft` (the single JD Auto-Pick entry: the inline palette card + toolbar buttons are gone) and `/vault` (notification inbox for the entry-enhancement + ingestion triggers). While a request is in flight a **progress ring spins around the orb** with a live elapsed-seconds counter, the progressive *"Slow network detected — retrying with Garud (Ns)…"* buffering state (Keep Waiting / Stop past 20s) and a **Stop (■) abort control** on every trigger; a concurrent second trigger is blocked with a *"Garud is already working overtime!"* warning.
- **Notification inbox + zero dead-end fallbacks (Milestone 2):** refine-entry contract warnings, QuickCraft auto-pick backfill/skip notes and any other Garud review notes ride the drawer's **unread inbox** (pulsing FAB badge) instead of blocking yellow toasts — and when every AI gateway is exhausted the backend's deterministic local synthesis answers `fallbackUsed: true`, surfaced as one subtle info toast (*"🦅 Garud gateway was busy — this result came from fast local mode"*).

### 📄 Multi-Template ATS Builder & Vector PDF Export

- **Viewport-locked `react-hook-form` studio:** a balanced 50/50 builder — dark-glass form column (left, single scroll region with pinned LiveScore + Stepper) beside a live A4 preview (right). One shared form instance drives everything via `reset()` (AI draft swaps, Undo snapshots, cache hydration) and `watch()` (live preview, live `[VERIFY]` counting), with `localStorage` persistence and refresh-safe progress.
- **3 ATS-friendly templates** (`TemplateSwitcher.jsx`, applied through a `data-template` attribute + template-scoped CSS):

  | Template | Typography | Ordering |
  |---|---|---|
  | **Classic Serif** | Centered EB Garamond · bold black rules | Education-first |
  | **Modern Teal** | Inter sans · teal accent bar | Experience-first |
  | **Executive Minimal** | Editorial serif name + IBM Plex Sans body · airy 1px rules | Experience & skills-forward |

- **Text-selectable vector PDF:** export uses a native `window.print()` pipeline (no html2pdf/rasterization) with a zero-margin `@page` and a full-bleed `.papertoprint` A4 sheet. The native vector export keeps every heading, bullet, skill tag and hyperlink **text-selectable** (no rasterization, no flattened bitmap) at full scale — the practical requirement most ATS parsers care about. (VyaparDock does not claim certification or guaranteed passage by any ATS.)
- **1-click Zero-Upload Re-Audit:** from `/edit_resume/view_form` (Milestone 1 rename — the legacy `/create_resume` redirects here), the live form state is serialized to text (`utils/serializeResume.js`) and POSTed directly as `resume_text` to `/analyse` — either against the **Old JD** (instant re-score) or a **New JD** (pre-loaded draft, refresh-safe via sessionStorage). The action bar is Milestone 3-clean: **Download PDF ↓** · **💾 Save Resume to Vault** · **＋ New Save in Vault** (both save buttons share one hook instance — they lock together with an inline spinner while any save is in flight). MS Word–style semantics: **Save** overwrites the open file in place (no prompt); **New Save / Save As** prompts for a unique filename and binds the new `resumeId` to the session.
- **Double-click inline tag editing (Milestone 6):** every rendered skill chip (Technical Skills categories, project tech stacks, …) turns into an inline input on double-click — Enter/blur commits through `sanitizeSkillTagList` + `capitalizeTag` (canonicalTags.json casing, dedupe, delete-on-clear), Escape cancels cleanly.

### 🗄️ Master Profile Vault & Storage Governance (Milestone 3)

- **Five-tab hub:** User Info · 📄 Resume Storage · ✉️ Cover Letters · 💼 JD Storage · 📌 **Saved Jobs** — Sandhaan's job saves (Save Job / Save JD / **Save Both** — one atomic request) land in the dedicated `savedJobs` bucket (Milestone 5 contract: `jobId` · match score · matched/missing skills · application status · `appliedResumeId`/`appliedResumeTitle` provenance). Each card carries an **interactive 4-stage status selector** (Saved → Applied → Interviewing → Rejected / Closed — `appliedAt` stamped on the first Applied marking), a direct **Apply Now** (the post-click *"Did you complete your application…? [Mark Applied]"* tracking toast auto-saves the listing as Applied), 🎯 Audit in Karman-o-Meter / ⚡ Tailor in QuickCraft shortcuts, 🗑 "Delete Job?" confirmations and the orange 🧹 Clear Storage button.
- **Atomic file-like resumes:** every saved resume is ONE unit (stable `resumeId` + editable filename + isolated payload). "Save Resume to Vault" overwrites the open file IN PLACE; "＋ New Save in Vault" creates an independent copy. Deleting one unit is a surgical MongoDB `$pull` — siblings and the profile are structurally untouched, and every delete rides a compact "Delete Resume?" / "Delete JD?" / "Delete Job?" confirmation.
- **Storage capacity, parameterized:** a per-user `maxStorageLimit` (default **10**, hard ceiling **20** for future premium tiers) drives the shared `StorageCapacityBar` on every storage surface — exact slot usage + fill percentage ("4 / 10 slots used (40% Full)") with an emerald → amber → rose fill bar. "New Save in Vault" is explicitly refused at the cap (no silent FIFO overwrites); in-place saves stay allowed.
- **Unique save names + redundant-payload guards:** save names are case-insensitively unique (duplicate names are rejected with a clear warning on create AND inline rename), and creating a copy of an identical snapshot (same payload + template) asks for confirmation first.
- **Bulk Clear-Storage:** a prominent orange 🧹 button headlines Resume Storage / JD Storage / Saved Jobs — gated by a strict SweetAlert2 warning naming the exact count — and empties EXACTLY one bucket per click (profile + the other buckets are never touched).
- **5-across resume grid:** Resume Storage renders a `lg:grid-cols-5` grid (5 × 2 rows for the full cap) with fluid, ResizeObserver-scaled A4 thumbnails — the 4th/5th card never overflows horizontally.

---

## 🔒 Privacy & Data Handling

The exact, verified data-handling truth of this platform (no blanket "we never store anything" claims):

- **Stateless analysis (`/karman_o_meter` uploads):** uploaded resume PDFs are parsed **in memory only** — the raw file is never persisted as a file on the server. The extracted text lives in the request/response cycle (and, at your discretion, in your own browser's sessionStorage for the zero-upload Re-Audit handoff).
- **Account-scoped Vault storage (`/vault`):** the Master Profile Vault is **stored in MongoDB Atlas under your authenticated Google OAuth account**. This includes your profile sections, saved resumes (atomic `resumeId` units), saved JDs, saved jobs (with application status) and cover letters. Unauthenticated visitors store nothing — the Vault requires a Google session, and every Vault API route answers `401` without it.
- **External AI processing:** resume/JD text submitted to the Garud AI drafting/refinement features is **sent to the configured external LLM providers** (NVIDIA NIM by default; OpenRouter / Groq / Gemini when their keys are configured). Auditing/scoring itself involves no LLM and no external calls.
- **Sandhaan job search:** queries hit the Jooble / Adzuna APIs (when keys are configured) behind an on-demand lazy TTL cache (see [Third-Party Attribution](#-third-party-attribution--licenses)); without keys, the built-in seeded Indian dataset serves results. Search queries are not tied to your Vault account.
- **How you delete your data — exact controls, all in `/vault`:**
  - **Single-item deletes:** 🗑 on every saved resume / JD / cover letter / saved job (each behind a compact "Delete Resume?" / "Delete JD?" / "Delete Job?" confirmation) — a surgical MongoDB `$pull` that never touches siblings or your profile.
  - **Bulk Clear-Storage:** the orange 🧹 button on each storage tab (Resume Storage, JD Storage, Saved Jobs — and cover letters) empties exactly that one bucket behind a strict SweetAlert2 warning naming the count.
  - **Profile:** the User Info tab is edited and saved like any form field — clear fields and save to erase them.
  - **Full account/vault deletion:** there is no self-serve "delete account" button yet — to erase everything, clear each storage bucket + the profile fields above, then contact the maintainer (or delete the Atlas documents for your `google_sub`) for complete removal. This is a documented gap tracked in the roadmap.

---

## 🏗️ System Architecture

```text
+---------------------------------------------------------------------------------------------------+
|                REACT FRONTEND  —  Vercel  —  React 19 + Vite 8 + Tailwind CSS v4                  |
|                                                                                                   |
|  /karman_o_meter        /edit_resume (+ /view_resume)     /quick_craft        /sandhaan           |
|  (PDF/text JD audit,    (viewport-locked RHF studio +     (visual tap-to-     (job search +      |
|   dual-score gauge,      Garud copilot FAB, vector PDF     drop canvas +       vault skill        |
|   What-If simulator)     export, atomic vault saves)       Garud auto-pick)    matching)          |
|                                                                                                   |
|  /vault — Master Profile Vault hub: User Info · Resume Storage · Cover Letters · JD Storage ·      |
|  Saved Jobs (capacity bars, atomic $pull deletes, Clear Storage)                                   |
|                                                                                                   |
|  Google Identity Services (@react-oauth/google)  ·  shared floating Garud dock on every AI        |
|  surface  ·  session cookie sent with credentials: 'include'                                       |
+----------------------------------------------------+----------------------------------------------+
                                                     |  HTTPS + HTTP-only session cookie (JWT, CORS-locked)
                                                     v
+---------------------------------------------------------------------------------------------------+
|                     FASTAPI BACKEND  —  Render  —  Python 3.12  —  uvicorn main:app               |
|                                                                                                   |
|  /api/auth/*        Google OAuth login · /me · logout (HS256 session cookie)                       |
|  /api/vault/*       Vault GET/PUT · atomic resume units · saved JDs/jobs/cover letters ·           |
|                     bulk Clear-Storage · project ingest · quickcraft auto-select                   |
|  /api/resume/*      per-entry refine-entry (zero-hallucination guardrails)                         |
|  /api/sandhaan/*    profile-skills · skill library/normalize · job search · save-jd · save-both    |
|  /analyse (= /karman_o_meter) · /generate-resume-draft · GET /health                               |
+--------------------------+---------------------------------+--------------------------------------+
                           |                                 |
                           v                                 v
+----------------------------------------------+  +-----------------------------------------------+
|          MONGODB ATLAS (motor, async)        |  |        NLP & LLM PIPELINE (in-process)        |
|                                              |  |                                               |
|  • users + master_vault documents            |  |  step1_pdfExtractor -> step2_textCleaner ->     |
|    (account-scoped: profile, savedResumes,   |  |  step3_scorer -> step4_keywordGap              |
|     savedJDs, savedCoverLetters, savedJobs)  |  |  (deterministic — no LLM in scoring)           |
|  • atomic $pull deletes + bucket Clear-      |  |  step6_resumeGenerator -> schema sanitizer     |
|    Storage ($set ONE bucket)                 |  |  sandhaan_engine -> skillBags, Karman job      |
|  • Sandhaan job_search_cache (lazy TTL,      |  |  scorer, Jooble/Adzuna connectors + seeded     |
|    900-3600s clamp)                          |  |  fallback dataset                              |
+----------------------------------------------+  +----------------------+------------------------+
                                                                         |
                                                                         v
+---------------------------------------------------------------------------------------------------+
|                     GARUD AI MULTI-PROVIDER CASCADE (OpenAI-compatible)                        |
|                                                                                                   |
|   NVIDIA NIM (qwen/qwen4-35b-a3b -> google/gemma-3-12b-it fallback)                             |
|        -> OpenRouter -> Groq -> Gemini (gemini-2.0-flash)   [each key-configured; progressive    |
|        -> deterministic LOCAL fallback (garud_local_fallback.py — 20s/35s/45s timeouts,          |
|          jittered backoff; auto-select/ingest/refine degrade to 200 fallbackUsed: true)          |
+---------------------------------------------------------------------------------------------------+
+---------------------------------------------------------------------------------------------------+
|                        SANDHAAN JOB AGGREGATORS (on-demand lazy TTL cache)                     |
|                                                                                                   |
|   Jooble (primary, ~100 req/day free tier) -> Adzuna (fallback) -> 31 seeded Indian jobs          |
|   Cache: normalized (query, location) key · {jobs, provider, fetchedAt, expiresAt} ·              |
|   default 1800s TTL clamped 900-3600s · NO background cron/polling                                |
+---------------------------------------------------------------------------------------------------+
```

---

## 📁 Repository Structure

Components are grouped by product domain under `src/components/` (Vault, QuickCraftWorkspace, Karman_o_meter, Sandhaan, Create_Resume — the last spans BOTH the `/edit_resume` studio and the `/view_resume` preview through shared components, so it is intentionally one folder), with shared UI in `common/`, shared logic in `src/utils/` and the API surface in `src/config.js`. The backend keeps its documented flat-module convention: `*_routes.py` = the HTTP route layer, `*_schemas.py` = the Pydantic contract layer, `database.py`/`vault_store.py` = the data layer, `pipeline/` = the analysis/AI engine layer.

```text
AI_Resume_Analyser/
├── VyaparDock/                          # Frontend — React 19 + Vite 8 + Tailwind CSS v4
│   ├── index.html                       # Google Fonts (EB Garamond, Inter, Lora, IBM Plex Sans…) + app shell
│   ├── vite.config.js                   # @vitejs/plugin-react + @tailwindcss/vite
│   ├── package.json                     # react 19, react-hook-form, react-router, react-toastify, sweetalert2 · license: MIT
│   ├── LICENSE                          # MIT (+ third-party attribution notes)
│   ├── CHANGELOG.md                     # Full dated engineering log (house format)
│   ├── ROADMAP.md                       # v1.0 -> v2.0 product roadmap
│   ├── .env.example                     # VITE_API_URL + VITE_GOOGLE_CLIENT_ID placeholders (safe to commit)
│   ├── .gitignore                       # node_modules, dist, .env (keeps .env.example), logs
│   └── src/
│       ├── main.jsx / App.jsx / App.css # Router (react-router) + global ToastContainer
│       ├── config.js                    # API_BASE_URL + ALL /api endpoints (auth, vault, sandhaan, skills)
│       ├── swalCompact.js               # Shared SweetAlert2 compact-dialog chrome constants
│       ├── index.css                    # Tailwind v4 + @media print A4 vector pipeline + template typography
│       ├── assets/                      # Hero/background images, icons
│       ├── utils/                       # clickGuard.js · garudRequests.js (global Garud telemetry/guard/stop) ·
│       │                                # garudNotifications.js · garudHistory.js (linked-list action history)
│       └── components/
│           ├── Home/                    # Landing page (Hero, ModeChooserModal, Main/Secondary content, Ender)
│           ├── Auth/                    # Google OAuth context, session cookie, CompletionRing
│           ├── Vault/                   # Master Profile Vault editor + 5 storage tabs + activeResumeStore +
│           │                            # useSaveResumeToVault (atomic MS Word-style save pipeline)
│           ├── QuickCraftWorkspace/     # Visual tap-to-drop CV builder + canvasModel + GarudAutoSelectModal
│           ├── Sandhaan/                # Milestone 3B — job-search workspace (Workspace, SkillPanel, JobFilters,
│           │                            # JobCard, JobDetailDrawer, sandhaanApi.js)
│           ├── Karman_o_meter/          # NLP audit UI (KarmanOMeter, KarmanResultsPage, ROMContext,
│           │                            # ROMComps/ inputs, ResultsComps/ ScoreGauge·SkillPill·ShareMenu)
│           ├── Create_Resume/           # /edit_resume studio + /view_resume preview (shared component tree)
│           │   ├── CreateResume.jsx     #   50/50 workspace, print routing, saved-resume quick-action
│           │   ├── FormEntry/           #   FEComponents (AICopilotBar Garud FAB, Stepper, OutletComps) + aiDraftUtils
│           │   ├── FormElements/        #   EntryFields (TagInput/TagInputNoLimit…), Containers, FormAuxiliaries
│           │   ├── PagePreview/         #   Live A4 sheet (PageComponent/*) + TemplateSwitcher
│           │   └── utils/               #   serializeResume.js · tagUtils.js · dateUtils.js · canonicalTags.json
│           ├── common/                  # Shared UI: FloatingGarudDock, GarudActionHistory, GarudWaitIndicator,
│           │                            # ApplyNowAnchor, ApplyToSavedJobDropdown, StorageCapacityBar, OneLineDescriptionBox
│           ├── buttons/                 # Navbutton, CTA1/CTA2, CreateResumeDropdown, Footerbutton
│           └── Navbar.jsx / NotFound404.jsx / UniversalWrapper.jsx
└── VyaparDock_Backend/                  # REST API — FastAPI + Python 3.12 (see the backend README for its full tree)
    ├── main.py                          # Uvicorn entry point — routers, /health, /analyse, /generate-resume-draft
    ├── *_routes.py / *_schemas.py       # Route layer (auth, vault, resume, sandhaan) + Pydantic contract layer
    ├── database.py / vault_store.py     # Async motor data layer + Master Profile Vault store
    ├── pipeline/                        # step1–step9 NLP/LLM engine + sandhaan_engine + garud_local_fallback + test.py
    ├── requirements.txt                 # fastapi, uvicorn, pymupdf, pdfplumber, scikit-learn, nltk, openai, motor, httpx…
    ├── render.yaml                      # Render Blueprint (uvicorn main:app)
    ├── .env.example                     # NIM / MongoDB / Google OAuth / JOOBLE / ADZUNA placeholders (no real secrets)
    ├── LICENSE · CHANGELOG.md · test_api.py (companion TestClient suite)
```

---

## 🧑‍💻 Local Development & Environment Setup

### 1. Backend (FastAPI — `VyaparDock_Backend/`)

```powershell
cd VyaparDock_Backend

# Create & activate the virtualenv (repo convention: vyapardock_env)
python -m venv vyapardock_env
.\vyapardock_env\Scripts\Activate.ps1

# Install runtime dependencies
pip install -r requirements.txt

# NLTK data required by the POS-filtered keyword gap analysis
python -m nltk.downloader punkt punkt_tab stopwords wordnet `
  averaged_perceptron_tagger averaged_perceptron_tagger_eng

# Configure credentials (AI drafting only — auditing works without a key)
Copy-Item .env.example .env   # then set NVIDIA_API_KEY + MONGODB_URI + GOOGLE_CLIENT_ID + JWT_SECRET_KEY in .env
```

> **Note:** `POST /generate-resume-draft` returns a clean `503` without `NVIDIA_API_KEY` (or when every configured gateway is exhausted); the Karman-o-meter audit pipeline runs fully offline. `.env` is git-ignored — `.env.example` contains placeholders only, never real credentials.

**Run the backend test suites (local verification gates):**

```powershell
.\vyapardock_env\Scripts\python.exe pipeline/test.py   # Sequential Steps 1–29 (fully offline — fake motor DB + mocked NIM/Google seams)
.\vyapardock_env\Scripts\python.exe test_api.py        # Companion endpoint TestClient suite (v1 surface)
```

### 2. Frontend (React + Vite — `VyaparDock/`)

```powershell
cd VyaparDock
npm install
npm run dev        # Vite dev server with --host (http://localhost:5173)
```

`src/config.js` automatically targets `http://localhost:8000` in dev and `https://vyapardock-backend.onrender.com` in production; override any time with a `VITE_API_URL` env variable.

**Verify the production build (local verification gates — no CI workflow is committed in either repository; these gates run locally on every change):**

```powershell
npm run build              # vite build
npx eslint <modified-files>   # scoped ESLint on every modified/moved JS/JSX file
```

---

## 📈 Product Validation & Roadmap (v2.0)

VyaparDock v1.0 was scoped from a **26-response user survey at NIT Warangal**, whose pain points — opaque ATS rejections, keyword stuffing without grounding, and tedious retyping for every new JD — directly shaped the closed-loop priorities shipped in v1.0.

- 📜 Shipped engineering history: [CHANGELOG.md](./CHANGELOG.md)
- 🗺️ Next roadmap phases (CI/CD & benchmarking, RAG grounding, v2.0): [ROADMAP.md](./ROADMAP.md)

> ℹ️ **Terminology:** internal engineering build labels are **Milestones** (Milestone 1 … Milestone 7 — see the CHANGELOG); "phases" below refer to the **product roadmap** only.

| Module | Status | What it does |
|---|---|---|
| 🗄️ **Master Profile Vault** (Saved Resumes · JD Storage · Saved Jobs · Cover Letter storage) | ✅ **Shipped** (Milestones 2B–5) | Google-OAuth account-scoped vault: atomic file-like saved resumes, JD storage, saved jobs with a 4-stage application tracker + resume-version provenance, per-user storage caps, atomic `$pull` deletes and bulk Clear-Storage. The cover-letter **storage** schema + endpoints are live; the cover-letter **drafting generator** is upcoming. |
| 🔍 **Sandhaan / VyaparSearch** | ✅ **Shipped** (Milestone 3B) | 2-column job-search workspace: Jooble live search behind a 30-min on-demand lazy cache (Adzuna + seeded fallback), vault skill-bag pill matching, Karman Match % badges, spam/dedupe pruning, 3-way save (Save Job / Save JD / Save Both) and 1-click "Tailor Resume in QuickCraft" / "Open in Karman-o-Meter" handoffs. |
| ✉️ **Cover Letter Drafting generator** | 🔜 Upcoming | Garud-grounded cover-letter drafts per saved job (the storage bucket already exists). |
| 🛡️ **Scam / Legit Job Detection** | 🔜 Upcoming | Rule-based + LLM classifier flagging upfront-fee traps, spoofed domains and vague unpaid-bond offers in postings, calls/SMS and offer letters. |
| 📊 **Live beta telemetry** | 🔜 Upcoming | Privacy-safe usage analytics for the beta cohort. |
| 💳 **Monetization (UPI tiering)** | 🔜 Upcoming | Premium `maxStorageLimit` tiers (the per-user cap + 20-slot ceiling are already built). |

---

## ⏱️ Benchmarks & Latency (verified local metrics)

Only metrics verified against the actual code/test suite are listed — no invented numbers:

- **Karman-o-Meter scoring (deterministic, offline, no LLM):** the full extract → clean → score → gap pipeline runs in-process; the test suite's dense-JD step (Step 21) asserts a **360-word JD scores in well under 10s** locally and caps recognized JD skills at 25. Typical local audits are sub-second on a laptop.
- **Vector PDF export (text-selectability):** verified structurally — the export path is the native `window.print()` pipeline only (zero html2canvas/html2pdf references in `src/`), and the `@media print` rules force `transform/filter/backdrop-filter: none` on every node so Chromium exports true vector text (no rasterization). Open the exported PDF and select any heading/bullet/link to verify.
- **Sandhaan cached vs. live queries:** a cache **hit** is served from the in-process `job_search_cache` with zero upstream HTTP calls (filter/pill/sort toggles never burn quota); a **live** Jooble call fires only on cache miss/expiry (TTL default 1800s, clamped 900–3600s) and is bounded by the connector timeout — any provider failure degrades seamlessly to Adzuna, then to the seeded dataset.
- **Garud multi-provider failover:** per-attempt timeouts step **20s → 35s → 45s** with jittered 0.8s/1.6s backoff across NVIDIA NIM (primary → fallback model) → OpenRouter → Groq → Gemini; on total exhaustion, auto-select/ingest/refine degrade to `200 fallbackUsed: true` (deterministic local synthesis) while full-CV drafting returns a clean `503`. The UI exposes a Stop (■) abort + a concurrent-call guard ("Garud is already working overtime!").

---

## ⚠️ Limitations

- **Domain coverage:** VyaparDock is best suited for **Software, Data, Analytics and Technical Engineering roles** — the canonical skill taxonomy (`pipeline/skillWords/`) is tech/data-focused, so non-technical JDs will score against a thinner skill dictionary.
- **What the scores mean:** Karman-o-Meter scores measure **semantic and keyword alignment against one specific Job Description** — they are not actual hiring odds, recruiter callback predictions, or a guaranteed ATS passage. "ATS-friendly" describes the text-selectable vector export, not a certification.
- **External LLM latency:** free-tier external providers (NVIDIA NIM, OpenRouter, Groq, Gemini) depend on **upstream provider load and network conditions** — the progressive retry/Stop UX exists precisely because free-tier latency varies; deterministic local fallbacks keep non-generative features (auto-select, ingestion, refinement) always available.
- **No self-serve account deletion yet** (see Privacy & Data Handling) and **no CI pipelines committed** — all verification gates (`pipeline/test.py`, `test_api.py`, `npm run build`, scoped ESLint) run locally.

---

## 📜 Third-Party Attribution & Licenses

- **VyaparDock code:** released under the **MIT License** — see [LICENSE](./LICENSE).
- **Skill taxonomy — Tanova (CC BY 4.0):** the canonical skill taxonomy powering `pipeline/skillWords/taxonomy.json` (v1.4.11) is derived from the **Tanova skill taxonomy**, used and attributed under the **Creative Commons Attribution 4.0 International (CC BY 4.0)** license — https://creativecommons.org/licenses/by/4.0/.
- **Jooble:** job results are powered by the **Jooble Job Search API** and used under Jooble's API terms. The UI attributes them (the *"via Jooble"* card chip + the *"Live/Cached via Jooble"* feed pill) and links each card directly to the source listing URL. Free-tier quota compliance: results are cached on-demand (30-min default TTL, 900–3600s clamp) with zero background polling, so filter/pill toggles never trigger extra upstream calls.
- **Adzuna:** fallback job results are attributed to **Adzuna** and used under the Adzuna API terms (attribution + direct source links as above; *"Live/Cached via Adzuna"* feed pill).
- **Seeded fallback:** when no provider keys are configured (or every provider fails), the built-in **31 seeded Indian job listings** (`source: "seeded_fallback"`) serve results — clearly labeled, never passed off as live data.

---

<sub>Built end-to-end · React 19 · FastAPI · NVIDIA NIM + multi-provider AI cascade · deployed on Vercel + Render · MIT licensed (see [LICENSE](./LICENSE))</sub>
