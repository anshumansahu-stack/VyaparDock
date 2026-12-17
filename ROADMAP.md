# VyaparDock — Product Roadmap & Architecture Plan (v1.0 → v2.0)

Current Status: v1.0 Live (Phase 0 Complete)

• Live Frontend: https://vyapar-dock.vercel.app (React 19, Vite, Tailwind CSS v4, React Hook Form)
• Live Backend: https://vyapardock-backend.onrender.com (FastAPI, Python 3.12, PyMuPDF, scikit-learn, NLTK, NVIDIA NIM)
• Shipped Core Loop: PDF/Text Audit (Karman-o-meter) → Grounded AI Auto-Draft & Bounded Refinement (Garud — The VyaparBot) → Multi-Template Vector A4 PDF Export → Zero-Upload Re-Audit (Old JD / New JD).

## Phase 1: Validation, CI/CD & Showcase (Weeks 1–2)

1. Evaluation Benchmark: Test 10–20 diverse Resume + JD pairs; log pre- vs. post-Garud Cosine/Coverage scores and track grounded bullet ratio vs. [VERIFY] flags.
2. User Feedback Sprint: Gather feedback from 5–10 external users (peers/seniors) and patch top UX or parsing edge cases.
3. Automated CI Pipeline: Add .github/workflows/ci.yml in both repos to run pytest (VyaparDock_Backend) and npm run build (VyaparDock) on every pull request/push.
4. Portfolio & Launch Assets: Update README.md with system architecture diagram and record a 2-minute end-to-end demo video.

## Phase 2: Production Hardening & RAG Grounding (Weeks 3–4)

1. Adversarial Prompt-Injection Defense: Test and sanitize untrusted resume/JD inputs (e.g., hidden white text saying "Ignore previous instructions") before passing context to NVIDIA NIM.
2. Abuse & Cost Protection: Add IP-based rate limiting (slowapi), file size/page caps, and daily token/request guardrails on /generate-resume-draft.
3. Resilience UX: Surface clear cold-start progress indicators for Render free-tier wake-ups and automatic fallback handling during upstream LLM timeouts.
4. RAG Bullet Retrieval (Vector Grounding): Index user master bullets using embeddings (nvidia/nv-embedqa-mistral-7b-v2 + FAISS/Chroma) so Garud retrieves the highest-signal source bullets for each JD requirement before rewriting.

## Phase 3: v2.0 — Accounts, Living Master Profile & Job Defense Suite

1. Auth & Persistent Database (MongoDB / Supabase):
   • Add user authentication and per-user usage tiers.
2. Living Master Profile ("Career Vault"):
   • Dedicated user workspace storing a canonical Master Profile (all projects, internships, skills, and achievements accumulated over time).
   • Quick-Log Entry + Garud Formatter: Users log new projects/achievements via rough notes or README snippets; Garud converts them into quantified, ATS-ready STAR bullets and appends them to the vault.
   • JD-Triggered Auto-Selection: Given any target JD, Garud ranks all stored projects/achievements in the user's vault and selects the highest-matching subset to compile a tailored 1-page A4 resume automatically.
3. Sandhaan (Live Job Discovery):
   • Integrate the Adzuna API queried directly from the user's extracted skill profile and location, displaying live job cards with instant Karman Match % badges and 1-click "Tailor CV with Garud" handoff.
4. Legit Job & Scam Detection Filter:
   • Rule-based + LLM classifier analyzing recruiter calls/SMS, job postings, and offer letters for red flags (upfront registration/training fees, spoofed domains, vague unpaid-bond traps).
5. Garud Interactive Copilot:
   • Context-aware chat assistant for guided site onboarding and JD-specific interview/resume Q&A.