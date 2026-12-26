# 🦅 VyaparDock — AI-Powered Resume Diagnostic & Tailoring Platform

**Audit → Grounded AI Tailoring → Vector ATS Export → Instant Re-Audit.**
VyaparDock is a closed-loop career platform: upload a resume PDF against a target job description, get a deterministic dual-score NLP diagnostic (**Karman-o-meter**), let the grounded AI copilot (**Garud — The VyaparBot**) tailor your bullets to that exact JD, export a true vector-text A4 PDF through 3 ATS-compliant templates, then re-audit the freshly built CV against the *old or a new* JD in one click — zero re-upload.

| | |
|---|---|
| 🚀 **Live Demo** | [https://vyapar-dock.vercel.app](https://vyapar-dock.vercel.app) |
| 🩺 **Backend Health / API Docs** | [https://vyapardock-backend.onrender.com](https://vyapardock-backend.onrender.com) — `GET /health` · interactive docs at `/docs` |

![React](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-latest-009688?style=flat&logo=fastapi&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat&logo=python&logoColor=white)
![NVIDIA NIM](https://img.shields.io/badge/NVIDIA_NIM-Qwen_35B-76B900?style=flat&logo=nvidia&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?style=flat&logo=vercel&logoColor=white)
![Render](https://img.shields.io/badge/Deployed_on-Render-46E3B7?style=flat&logo=render&logoColor=white)

> 🔒 **Privacy first:** resumes are processed ephemerally in memory and are never stored on the servers.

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

`pipeline/step6_resumeGenerator.py` · `POST /generate-resume-draft` · NVIDIA NIM.

- **Strict-JSON structuring via NVIDIA NIM:** the raw `extracted_resume_text` returned by `/analyse` plus the target JD are sent to **`qwen/qwen4-35b-a3b`** (with automatic fallback to **`google/gemma-3-12b-it`** on upstream errors) through the OpenAI-compatible chat completions API at `temperature=0.2`.
- **Schema sanitizer:** a deterministic Python post-processor guarantees the model output matches the frontend form schema *exactly* — all 20 top-level keys (Phase 1 added the optional `organisationalEmail`), exact casing, zero `null`s, normalized dates, `\n– ` bullet separators, capped skill stacks, non-empty `skillList` arrays.
- **Grounded tailoring:** every personal fact (employers, degrees, GPA, dates) must come from the uploaded resume — the model is forbidden from inventing experience. Experience bullets are rewritten with strong action verbs and measurable impact aligned to the JD.
- **Bounded iterative refinement:** "Tell Garud what to refine" (plus 3 quick chips) applies surgical refinement instructions; a hard stop at **5 rounds** (`MAX_GARUD_ROUNDS`) prevents endless churn, with a Draft `v{N}` version stack and one-click Undo.
- **Anti-hallucination `[VERIFY]` tags:** unverified skill suggestions land in a `Suggested Skills [VERIFY]` category and any inferred claim is tagged `[VERIFY]`. A live amber counter on the builder and the Garud FAB tracks them; **Approve & Finalize** recursively strips all markers only after explicit user review.
- **Unified floating Garud dock (Phase 2):** the SAME 🦅 floating button + drawer serves every AI surface — `/edit_resume` (builder copilot), `/quick_craft` (the single JD Auto-Pick entry: the inline palette card + toolbar buttons are gone) and `/vault` (notification inbox for the entry-enhancement + ingestion triggers). While a request is in flight a **progress ring spins around the orb** with a live elapsed-seconds counter and the progressive *"Slow network detected — retrying with Garud (Ns)…"* buffering state (Keep Waiting / Cancel past 20s) on every trigger (Enhance CV, Enhance One-Liner, Vault enhance, Smart Ingestion, QuickCraft auto-pick).
- **Notification inbox + zero dead-end fallbacks (Phase 2):** refine-entry contract warnings (e.g. bullet-count deviations), QuickCraft auto-pick backfill/skip notes and any other Garud review notes ride the drawer's **unread inbox** (pulsing FAB badge) instead of blocking yellow toasts — and when every AI gateway is exhausted the backend's deterministic local synthesis answers `fallbackUsed: true`, surfaced as one subtle info toast (*"🦅 Garud gateway was busy — this result came from fast local mode"*).

### 📄 Multi-Template ATS Builder & Vector PDF Export

- **Viewport-locked `react-hook-form` studio:** a balanced 50/50 builder — dark-glass form column (left, single scroll region with pinned LiveScore + Stepper) beside a live A4 preview (right). One shared form instance drives everything via `reset()` (AI draft swaps, Undo snapshots, cache hydration) and `watch()` (live preview, live `[VERIFY]` counting), with `localStorage` persistence and refresh-safe progress.
- **3 ATS-compliant templates** (`TemplateSwitcher.jsx`, applied through a `data-template` attribute + template-scoped CSS):

  | Template | Typography | Ordering |
  |---|---|---|
  | **Classic Serif** | Centered EB Garamond · bold black rules | Education-first |
  | **Modern Teal** | Inter sans · teal accent bar | Experience-first |
  | **Executive Minimal** | Editorial serif name + Inter body · airy 1px rules | Experience & skills-forward |

- **True selectable-text vector PDF:** export uses a native `window.print()` pipeline (no html2pdf/rasterization) with a zero-margin `@page` and a full-bleed `.papertoprint` A4 sheet — exported PDFs contain 100% selectable, OCR/ATS-parseable vector type at full scale.
- **1-click Zero-Upload Re-Audit:** from `/edit_resume/view_form` (Phase 1 rename — the legacy `/create_resume` redirects here), the live form state is serialized to text (`utils/serializeResume.js`) and POSTed directly as `resume_text` to `/analyse` — either against the **Old JD** (instant re-score) or a **New JD** (pre-loaded draft, refresh-safe via sessionStorage). The action bar is Phase 3-clean: **Download PDF ↓** · **💾 Save Resume to Vault** · **＋ New Save in Vault** (both save buttons share one hook instance — they lock together with an inline spinner while any save is in flight).

### 🗄️ Master Profile Vault & Storage Governance (Phase 3)

- **Five-tab hub:** User Info · 📄 Resume Storage · ✉️ Cover Letters · 💼 JD Storage · 📌 **Saved Jobs** — Sandhaan's job saves (Save Job / Save JD / **Save Both** — one atomic request) land in the dedicated `savedJobs` bucket (Phase 5 contract: `jobId` · match score · matched/missing skills · application status). Each card carries an **interactive 4-stage status selector** (Saved → Applied → Interviewing → Rejected / Closed — `appliedAt` stamped on the first Applied marking), a direct **Apply Now** (the post-click *"Did you complete your application…? [Mark Applied]"* tracking toast auto-saves the listing as Applied), 🎯 Audit in Karman-o-Meter / ⚡ Tailor in QuickCraft shortcuts, 🗑 "Delete Job?" confirmations and the orange 🧹 Clear Storage button.
- **Atomic file-like resumes:** every saved resume is ONE unit (stable `resumeId` + editable filename + isolated payload). "Save Resume to Vault" overwrites the open file IN PLACE; "＋ New Save in Vault" creates an independent copy. Deleting one unit is a surgical MongoDB `$pull` — siblings and the profile are structurally untouched, and every delete rides a compact "Delete Resume?" / "Delete JD?" / "Delete Job?" confirmation.
- **Storage capacity, parameterized:** a per-user `maxStorageLimit` (default **10**, hard ceiling **20** for future premium tiers) drives the shared `StorageCapacityBar` on every storage surface — exact slot usage + fill percentage ("4 / 10 slots used (40% Full)") with an emerald → amber → rose fill bar. "New Save in Vault" is explicitly refused at the cap (no silent FIFO overwrites); in-place saves stay allowed.
- **Unique save names + redundant-payload guards:** save names are case-insensitively unique (duplicate names are rejected with a clear warning on create AND inline rename), and creating a copy of an identical snapshot (same payload + template) asks for confirmation first.
- **Bulk Clear-Storage:** a prominent orange 🧹 button headlines Resume Storage / JD Storage / Saved Jobs — gated by a strict SweetAlert2 warning naming the exact count — and empties EXACTLY one bucket per click (profile + the other buckets are never touched).
- **5-across resume grid:** Resume Storage renders a `lg:grid-cols-5` grid (5 × 2 rows for the full cap) with fluid, ResizeObserver-scaled A4 thumbnails — the 4th/5th card never overflows horizontally.

---

## 🏗️ System Architecture

```text
+--------------------------------------------------------------------------------+
|              FRONTEND  -  Vercel  -  React 19 + Vite 8 + Tailwind CSS v4       |
|                                                                                |
|   Karman-o-meter UI        Create_Resume Builder          Garud FAB            |
|   (PDF / text JD audit,    (viewport-locked 50/50         (floating grounded   |
|    dual-score results)      react-hook-form studio)        AI copilot popover) |
+--------------------+                                 +-------------------------+
                     |  POST /karman_o_meter           |  POST /generate-resume-draft
                     |  (multipart: resume_file OR     |  (JSON: resume_text + JD +
                     |   resume_text, + job_description)|   draft + instruction)
                     v                                 v
+--------------------------------------------------------------------------------+
|                REST API  -  Render  -  FastAPI + Uvicorn  -  Python 3.12       |
|                                                                                |
|   GET /health        POST /analyse ( == /karman_o_meter )                      |
|                      POST /generate-resume-draft        CORS-locked origins    |
+----------------------------------+---------------------------------------------+
                                   v
+--------------------------------------------------------------------------------+
|                       NLP & LLM PIPELINE  -  Python 3.12                       |
|                                                                                |
|  step1_pdfExtractor -> step2_textCleaner -> step3_scorer -> step4_keywordGap   |
|  (PyMuPDF/pdfplumber  (NFKC + token      (TF-IDF cosine   (POS-filtered gap    |
|   4-stage fallback)    normalization)     + JD coverage)   analysis)           |
|                                                                                |
|  step6_resumeGenerator  ->  schema sanitizer (20-key form contract, [VERIFY])  |
+----------------------------------+---------------------------------------------+
                                   v
+--------------------------------------------------------------------------------+
|              EXTERNAL INFERENCE  -  NVIDIA NIM API (OpenAI-compatible)         |
|                                                                                |
|    qwen/qwen4-35b-a3b  ---automatic fallback--->  google/gemma-3-12b-it        |
+--------------------------------------------------------------------------------+
```

---

## 📁 Repository Structure

```text
AI_Resume_Analyser/
├── VyaparDock/                          # Frontend — React 19 + Vite + Tailwind v4
│   ├── index.html                       # Google Fonts (EB Garamond, Inter, ...) + app shell
│   ├── vite.config.js                   # @vitejs/plugin-react + @tailwindcss/vite
│   ├── package.json                     # react 19, react-hook-form, react-router, react-toastify, sweetalert2
│   ├── CHANGELOG.md                     # Full dated engineering log
│   ├── ROADMAP.md                       # v1.0 -> v2.0 product roadmap
│   └── src/
│       ├── main.jsx / App.jsx           # Router + global ToastContainer
│       ├── config.js                    # API_BASE_URL + all /api endpoints (auth, vault,
│       │                                # sandhaan job search, skills library/normalize)
│       ├── index.css                    # Tailwind v4 + @media print A4 vector pipeline
│       ├── assets/                      # Hero/background images, icons
│       └── components/
│           ├── Home/                    # Landing page (Hero, Main/Secondary content)
│           ├── Auth/                    # Google OAuth context, session cookie, CompletionRing
│           ├── Vault/                   # Master Profile Vault editor + 5 storage tabs
│           │                            #   (resumes / cover letters / JDs / jobs) with
│           │                            #   capacity bars + Clear Storage (Phase 3)
│           ├── QuickCraftWorkspace/     # Visual tap-to-drop CV builder + unified floating
│           │                            #   Garud dock (JD auto-pick, Phase 2 Task 3)
│           ├── Sandhaan/                # Phase 3B — VyaparSearch job-search workspace
│           │   ├── SandhaanWorkspace.jsx#   2-column search UI (chips, feed, drawer, handoffs)
│           │   ├── SkillPanel.jsx       #   "Skills That I Have" pill engine + library search
│           │   ├── JobFilters.jsx       #   Experience / salary / date / work-mode filters
│           │   ├── JobCard.jsx          #   Job card + color-coded Karman Match % badge
│           │   ├── JobDetailDrawer.jsx  #   Karman skill-gap breakdown + Save/QuickCraft/Karman CTAs
│           │   └── sandhaanApi.js       #   fetch wrappers (credentials: 'include') + JD text composer
│           ├── Karman_o_meter/          # NLP audit UI
│           │   ├── KarmanOMeter.jsx     #   /analyse submit (resume_file | resume_text)
│           │   ├── KarmanResultsPage.jsx#   Dual-score gauge, What-If simulator, Garud handoff
│           │   ├── ROMContext.jsx       #   Diagnostic state + sessionStorage persistence
│           │   ├── ROMComps/            #   Input fields (FileEntry, TextAreaEntry, ...)
│           │   └── ResultsComps/        #   ScoreGauge, SkillPill, ShareMenu
│           └── Create_Resume/           # Resume builder + Garud copilot
│               ├── CreateResume.jsx     #   50/50 viewport-locked workspace, print routing
│               ├── FormEntry/
│               │   ├── FEComponents/    #   AICopilotBar (Garud FAB + notification drawer),
│               │   │                    #   GarudFieldButton, Stepper, OutletComps
│               │   └── aiDraftUtils.js  #   normalizeAiDraft, stripVerifyMarkers, countVerifyTokens
│               ├── FormElements/        #   EntryFields, Containers, FormAuxiliaries
│               ├── PagePreview/         #   Live A4 sheet
│               │   ├── PageComponent/   #   Header, Education, Experience, ... (cqw-scaled)
│               │   └── TemplateSwitcher.jsx  # Classic Serif / Modern Teal / Executive Minimal
│               └── utils/serializeResume.js  # Zero-upload re-audit text serializer
└── VyaparDock_Backend/                  # REST API — FastAPI + Python 3.12
    ├── main.py                          # /health, /analyse (+aliases), /generate-resume-draft,
    │                                    # + auth / vault / resume / sandhaan routers
    ├── database.py                      # Lazy async motor singleton (503-degrades without MONGODB_URI)
    ├── auth_session.py / auth_routes.py # Google OAuth + HS256 session cookie surface
    ├── auth_vault_schemas.py            # Pydantic contracts (vault, artifacts, ingest, refine)
    ├── vault_store.py / vault_routes.py # Master Profile Vault + artifact buckets under the
│                                    #   per-user maxStorageLimit (default 10 / ceiling 20)
    ├── resume_routes.py                 # POST /api/resume/refine-entry
    ├── sandhaan_routes.py               # Phase 3A/3B — profile-skills, skills library/normalize,
    │                                    # job search, one-click save-jd
    ├── sandhaan_schemas.py              # Sandhaan Pydantic contracts (search/job card/save-jd)
    ├── requirements.txt                 # fastapi, uvicorn, pymupdf, pdfplumber, scikit-learn,
    │                                    # nltk, wordninja, openai, motor, httpx, ...
    ├── render.yaml                      # Render deploy config (NLTK data in buildCommand)
    ├── .env.example                     # NVIDIA / MongoDB / Google / JOOBLE_API_KEY / cache TTL templates
    ├── test_api.py                      # Endpoint integration tests
    └── pipeline/
        ├── step1_pdfExtractor.py        # Multi-stage PyMuPDF/pdfplumber fallback chain
        ├── step2_textCleaner.py         # NFKC + token normalization
        ├── step3_scorer.py              # TF-IDF cosine + JD coverage scoring
        ├── step4_keywordGap.py          # Skill isolation + POS-filtered keyword gaps
        ├── step5_schemas.py             # Pydantic request/response contracts
        ├── step6_resumeGenerator.py     # NVIDIA NIM drafting + schema sanitizer
        ├── step7_projectIngest.py       # Garud README/proof project ingestion
        ├── step8_quickcraftAutoSelect.py# Garud JD auto-select for QuickCraft
        ├── step9_entryRefiner.py        # Per-entry granular refinement
        ├── sandhaan_engine.py           # Phase 3B — skillBags extractor, master skill library,
        │                                # Jooble/Adzuna providers + seeded fallback, on-demand
        │                                # lazy TTL job cache, spam pruner, Karman job scorer
        ├── skillWords/                  # Approved skill taxonomy (skill_terms.json, canonicalTags.json)
        └── test.py                      # Pipeline unit tests (Steps 1-19)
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

# Configure NVIDIA NIM credentials (AI drafting only — auditing works without a key)
Copy-Item .env.example .env   # then set NVIDIA_API_KEY in .env

# Run the API (http://localhost:8000, interactive docs at /docs)
uvicorn main:app --reload
```

> **Note:** `POST /generate-resume-draft` returns `503` without `NVIDIA_API_KEY`; the Karman-o-meter audit pipeline runs fully offline.

**Run the backend test suites:**

```powershell
.\vyapardock_env\Scripts\python.exe pipeline/test.py   # Pipeline unit tests (Steps 1-8)
.\vyapardock_env\Scripts\python.exe test_api.py        # API endpoint tests
```

### 2. Frontend (React + Vite — `VyaparDock/`)

```powershell
cd VyaparDock
npm install
npm run dev        # Vite dev server with --host (http://localhost:5173)
```

`src/config.js` automatically targets `http://localhost:8000` in dev and `https://vyapardock-backend.onrender.com` in production; override any time with a `VITE_API_URL` env variable.

**Verify the production build:**

```powershell
npm run build      # vite build (also the CI gate)
npm run lint       # ESLint
```

---

## 📈 Product Validation & Roadmap (v2.0)

VyaparDock v1.0 was scoped from a **26-response user survey at NIT Warangal**, whose pain points — opaque ATS rejections, keyword stuffing without grounding, and tedious retyping for every new JD — directly shaped the closed-loop priorities shipped in v1.0.

- 📜 Shipped engineering history: [CHANGELOG.md](./CHANGELOG.md)
- 🗺️ Next phases (CI/CD & benchmarking, RAG grounding, v2.0): [ROADMAP.md](./ROADMAP.md)

**Upcoming v2.0 modules:**

| Module | What it does |
|---|---|
| 🗄️ **Living Career Vault** | Persistent master profile; quick-log rough notes and Garud converts them into quantified ATS-ready STAR bullets, auto-selecting the highest-matching subset per JD |
| 🔍 **Sandhaan / VyaparSearch** *(shipped — Phase 3B)* | 2-column job-search workspace: Jooble live search behind a 30-min on-demand lazy cache, vault skill-bag pill matching, Karman Match % badges, spam/dedupe pruning, one-click save to Vault JD Storage and 1-click "Tailor Resume in QuickCraft" / "Open in Karman-o-Meter" handoffs |
| 🛡️ **Scam / Legit Job Detection** | Rule-based + LLM classifier flagging upfront-fee traps, spoofed domains and vague unpaid-bond offers in postings, calls/SMS and offer letters |

---

<sub>Built end-to-end · React 19 · FastAPI · NVIDIA NIM · deployed on Vercel + Render</sub>
