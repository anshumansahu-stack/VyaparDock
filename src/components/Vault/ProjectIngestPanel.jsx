// Subphase 2C — Smart Project Ingestion panel (rendered inside every project
// card in /vault).
//
// Per-project mode toggle (persisted to the draft entry's `projectType`):
//   • Technical — README.md/.txt upload (FileReader) or an expandable paste
//     textarea → "✨ Analyze README with Garud" → POST /api/vault/projects/ingest.
//     Generated ATS bullets are appended to the project description (deduped,
//     vault "– " convention) and the backend's source-verified canonical skills
//     render as clickable chips (+ Add per chip / + Add All, merged through
//     sanitizeSkillTagList — nothing is ever auto-overwritten).
//   • Non-technical — proof-of-work link input with client-side http(s)
//     validation + Google Drive sharing hint, and an optional notes textarea →
//     "✨ Summarize Proof with Garud" (same endpoint; the backend fetches safe
//     URL metadata with a graceful private/blocked fallback).
// FINAL v2 polish — the response's extractedTitle / extractedStartDate /
// extractedEndDate (deterministically validated anti-fabrication metadata) are
// auto-filled into the EMPTY corresponding project fields; user-entered data
// is never overwritten.
// projectType / proofUrl / sourceNotes persist into the draft project entry via
// onChange → PUT /api/vault (vault_store._apply_project_extensions).
import { useId, useRef, useState } from 'react'
import { toast } from 'react-toastify'
import { PROJECT_INGEST_ENDPOINT } from '../../config'
import { sanitizeSkillTagList } from '../Create_Resume/utils/tagUtils.js'
import {
  beginGarudRequest,
  endGarudRequest,
  notifyGarudFallback,
  startJdProcessingRequest,
} from '../../utils/garudRequests'
import { allowClick } from '../../utils/clickGuard'
// Phase 2 (Task 2) — live elapsed/slow-buffer wait indicator for the
// README/proof ingestion request.
import GarudWaitIndicator from '../common/GarudWaitIndicator'

// Client-side proof URL validation — mirrors the backend's ^https?:// gate.
const isValidHttpUrl = (value) => /^https?:\/\/\S+/i.test(String(value || '').trim())

// Bullet lines normalize to the vault "– " convention for dedupe comparisons.
const normalizeBulletLine = (line) =>
  String(line || '').replace(/^[-–—]\s*/, '').trim().toLowerCase()

const inputClasses =
  'w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 transition-colors focus:border-indigo-300/60 focus:outline-none'
const pillButtonClasses =
  'cursor-pointer rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white/80 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/10 hover:text-white'
const analyzeButtonClasses =
  'cursor-pointer self-start rounded-full border border-emerald-400/40 bg-emerald-500/20 px-4 py-1.5 text-xs font-bold text-emerald-100 transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-500/35 disabled:pointer-events-none disabled:opacity-50'
const chipClasses =
  'cursor-pointer rounded-full border border-indigo-300/40 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-semibold text-indigo-100 transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-500/30'
const modeButtonClasses = (active) =>
  'cursor-pointer px-3 py-1 text-[11px] font-bold transition-colors ' +
  (active
    ? 'bg-indigo-400/30 text-white'
    : 'text-white/50 hover:bg-white/10 hover:text-white/80')

const ProjectIngestPanel = ({ project, onChange, existingSkills = [] }) => {
  const projectType = project.projectType === 'non_technical' ? 'non_technical' : 'technical'
  const proofUrl = project.proofUrl || ''
  const sourceNotes = project.sourceNotes || ''
  // Technical-mode README editor text (local until uploaded/analyzed, then
  // mirrored into the draft's sourceNotes so it persists with the vault).
  const [rawText, setRawText] = useState(sourceNotes)
  const [pasteOpen, setPasteOpen] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [result, setResult] = useState(null)
  const [urlError, setUrlError] = useState('')
  const fileInputRef = useRef(null)
  // Phase 2 (Task 2) — live elapsed-seconds / slow-network wait state +
  // Keep Waiting / Cancel controls for the in-flight ingestion request.
  const [wait, setWait] = useState(null)
  const ingestControlsRef = useRef(null)
  // Per-INSTANCE spam-guard key (each project card's panel is its own window) —
  // useId is the purity-safe, stable per-instance primitive.
  const guardKey = useId()

  const handleModeToggle = (nextType) => {
    if (nextType === projectType) return
    onChange('projectType', nextType)
    setResult(null)
  }

  const handleFileUpload = (event) => {
    const file = event.target.files?.[0]
    event.target.value = '' // allow re-selecting the same file
    if (!file) return
    if (!/\.(md|txt)$/i.test(file.name) && !/^text\//.test(file.type)) {
      toast.error('Only .md / .txt README files are supported.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const text = String(reader.result || '')
      setRawText(text)
      onChange('sourceNotes', text) // persist the raw README into the draft entry
      toast.success(`README loaded: ${file.name} (${text.length} chars)`)
    }
    reader.onerror = () => {
      toast.error('Could not read that file — try pasting the README instead.')
    }
    reader.readAsText(file)
  }

  const appendBullets = (bullets) => {
    const incoming = bullets.map((bullet) => String(bullet || '').trim()).filter(Boolean)
    if (!incoming.length) return
    const existingLines = String(project.projectdescription || '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    const existingKeys = new Set(existingLines.map(normalizeBulletLine))
    const additions = incoming.filter((bullet) => !existingKeys.has(normalizeBulletLine(bullet)))
    if (!additions.length) {
      toast.info('Those bullets are already in the description.')
      return
    }
    const merged = [
      ...existingLines,
      ...additions.map((bullet) => (bullet.startsWith('–') ? bullet : `– ${bullet}`)),
    ].join('\n')
    onChange('projectdescription', merged)
  }

  // Merge suggested skills into the project's skillstack through the canonical
  // frontend sanitizer (dedupe + capitalization) — explicit user action only.
  const mergeSkills = (skills) => {
    const mergedTags = sanitizeSkillTagList([project.skillstack || '', ...skills])
    onChange('skillstack', mergedTags.join(', '))
  }

  // FINAL v2 polish — README metadata auto-fill: NON-EMPTY extractedTitle /
  // extractedStartDate / extractedEndDate land in the EMPTY corresponding
  // project fields only (user-entered data is NEVER overwritten). The backend
  // deterministically blanks anything not explicitly stated in the source
  // (title must appear verbatim; dates must match YYYY-MM / YYYY-MM-DD and
  // appear in the source; "Present" only for an explicitly ongoing project),
  // so auto-fill can never fabricate. An ongoing project's endDate stays
  // locked to "Present" by the v1 isCurrent invariant, so it is skipped there.
  const autoFillExtractedMetadata = (data) => {
    const filledFields = []
    const extractedTitle = String(data?.extractedTitle || '').trim()
    if (extractedTitle && !String(project.projecttitle || '').trim()) {
      onChange('projecttitle', extractedTitle)
      filledFields.push('title')
    }
    const extractedStart = String(data?.extractedStartDate || '').trim()
    if (extractedStart && !String(project.startDate || '').trim()) {
      onChange('startDate', extractedStart)
      filledFields.push('start date')
    }
    const extractedEnd = String(data?.extractedEndDate || '').trim()
    if (extractedEnd && !project.isCurrent && !String(project.endDate || '').trim()) {
      onChange('endDate', extractedEnd)
      filledFields.push('end date')
    }
    if (filledFields.length > 0) {
      toast.info(`📌 Garud auto-filled the ${filledFields.join(', ')} from the README`)
    }
  }

  const runIngest = async () => {
    if (!allowClick(`${guardKey}-ingest`)) return
    const notes = projectType === 'technical' ? rawText.trim() : String(sourceNotes).trim()
    const trimmedUrl = proofUrl.trim()
    if (projectType === 'technical' && !notes) {
      toast.error('Upload or paste the README.md content first.')
      return
    }
    if (projectType === 'non_technical') {
      if (trimmedUrl && !isValidHttpUrl(trimmedUrl)) {
        setUrlError('Enter a valid http(s) URL (e.g. https://drive.google.com/…).')
        toast.error('Enter a valid http(s) proof-of-work URL.')
        return
      }
      if (!trimmedUrl && !notes) {
        toast.error('Add a proof link (https://…) or notes for Garud to analyze.')
        return
      }
    }
    setAnalyzing(true)
    // Guardrail 1 — Save Vault stays locked while the README ingestion runs.
    beginGarudRequest()
    // Phase 2 (Task 2) — ADAPTIVE wait: live elapsed counter + the progressive
    // "Slow network detected — retrying with Garud (Ns)…" state past 20s.
    setWait({ elapsed: 0, slow: false, keepWaiting: false })
    try {
      if (notes && projectType === 'technical') onChange('sourceNotes', notes)
      const { promise, cancel, keepWaiting } = startJdProcessingRequest(
        PROJECT_INGEST_ENDPOINT,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectType,
            title: project.projecttitle || '',
            rawText: notes,
            proofUrl: trimmedUrl,
            existingSkills,
          }),
        },
        { onWait: setWait }
      )
      ingestControlsRef.current = { cancel, keepWaiting }
      const response = await promise
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.detail || `Ingestion failed (HTTP ${response.status})`)
      }
      setResult(data)
      appendBullets(data?.bullets || [])
      // Phase 2 — SUBTLE fallback status: the backend's deterministic local
      // synthesis took over (gateway exhausted) → one calm info toast.
      notifyGarudFallback(data)
      // FINAL v2 polish — surface the explicitly-stated README title/timeline
      // in the EMPTY project fields (never overwriting user data).
      autoFillExtractedMetadata(data)
      toast.success(
        `Garud drafted ${(data?.bullets || []).length} bullet(s)` +
          (data?.suggestedSkills?.length
            ? ` + ${data.suggestedSkills.length} skill suggestion(s)`
            : ''),
      )
    } catch (error) {
      if (error?.isJdCancelled) {
        toast.info('Garud ingestion cancelled')
      } else {
        toast.error(error?.message || 'Garud ingestion failed')
      }
      console.error('[Vault] Project ingest failed:', error)
    } finally {
      ingestControlsRef.current = null
      setWait(null)
      endGarudRequest()
      setAnalyzing(false)
    }
  }

  const analyzeLabel =
    projectType === 'technical'
      ? '✨ Analyze README with Garud'
      : '✨ Summarize Proof with Garud'

  return (
    <div className='mt-4 flex flex-col gap-3 rounded-2xl border border-indigo-400/25 bg-indigo-950/20 p-4'>
      {/* Mode toggle + header */}
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <span className='text-[11px] font-bold uppercase tracking-widest text-indigo-200/80'>
          🦅 Garud Smart Ingestion
        </span>
        <div className='flex overflow-hidden rounded-full border border-white/15'>
          <button
            type='button'
            onClick={() => handleModeToggle('technical')}
            className={modeButtonClasses(projectType === 'technical')}
          >
            🧑‍💻 Technical
          </button>
          <button
            type='button'
            onClick={() => handleModeToggle('non_technical')}
            className={modeButtonClasses(projectType === 'non_technical')}
          >
            🎯 Non-Technical
          </button>
        </div>
      </div>

      {projectType === 'technical' ? (
        <>
          <div className='flex flex-wrap items-center gap-2'>
            <input
              ref={fileInputRef}
              type='file'
              accept='.md,.txt,text/markdown,text/plain'
              onChange={handleFileUpload}
              className='hidden'
            />
            <button
              type='button'
              onClick={() => fileInputRef.current?.click()}
              className={pillButtonClasses}
            >
              📄 Upload README (.md/.txt)
            </button>
            <button
              type='button'
              onClick={() => setPasteOpen((prev) => !prev)}
              className={pillButtonClasses}
            >
              📋 Paste README.md {pasteOpen ? '▴' : '▾'}
            </button>
          </div>
          {pasteOpen ? (
            <textarea
              rows={6}
              value={rawText}
              onChange={(event) => setRawText(event.target.value)}
              placeholder='# Project README… (markdown or plain text)'
              className={`${inputClasses} resize-y`}
            />
          ) : (
            rawText.trim() && (
              <p className='text-[11px] text-white/45'>
                README loaded: {rawText.trim().length} chars ·{' '}
                <button
                  type='button'
                  onClick={() => setPasteOpen(true)}
                  className='cursor-pointer underline'
                >
                  edit
                </button>
              </p>
            )
          )}
        </>
      ) : (
        <>
          <label className='flex flex-col gap-1 text-xs text-white/60'>
            Proof-of-Work Link (Live URL or Public Google Drive Link)
            <input
              type='text'
              value={proofUrl}
              onChange={(event) => {
                const nextValue = event.target.value
                onChange('proofUrl', nextValue)
                setUrlError(
                  nextValue.trim() && !isValidHttpUrl(nextValue)
                    ? 'Enter a valid http(s) URL.'
                    : '',
                )
              }}
              placeholder='https://drive.google.com/… or https://your-demo.live'
              className={
                urlError
                  ? `${inputClasses} border-rose-400/60 focus:border-rose-300/70`
                  : inputClasses
              }
            />
            {urlError && (
              <span className='text-[11px] font-semibold text-rose-300'>{urlError}</span>
            )}
            <span className='text-[11px] leading-snug text-amber-200/70'>
              💡 Google Drive: set sharing to "Anyone with the link" so Garud can read
              the metadata. Private links fall back gracefully to your notes.
            </span>
          </label>
          <label className='flex flex-col gap-1 text-xs text-white/60'>
            Notes / Doc Excerpt for Garud AI (optional)
            <textarea
              rows={4}
              value={sourceNotes}
              onChange={(event) => onChange('sourceNotes', event.target.value)}
              placeholder='Summarize the impact, your role and outcomes… (no technical jargon needed)'
              className={`${inputClasses} resize-y`}
            />
          </label>
        </>
      )}

      <button type='button' onClick={runIngest} disabled={analyzing} className={analyzeButtonClasses}>
        {analyzing ? (
          <span className='inline-flex items-center gap-2'>
            <span className='h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent' />
            Garud is analyzing…
          </span>
        ) : (
          analyzeLabel
        )}
      </button>

      {/* Phase 2 (Task 2) — live elapsed/slow-buffer indicator while the
          ingestion runs (renders nothing idle). */}
      {analyzing && (
        <GarudWaitIndicator
          wait={wait}
          label='Analyzing with Garud…'
          onKeepWaiting={() => ingestControlsRef.current?.keepWaiting?.()}
          onCancel={() => ingestControlsRef.current?.cancel?.()}
        />
      )}

      {/* Reviewable results — bullets were appended above; skills as chips */}
      {result && (
        <div className='flex flex-col gap-2 rounded-xl border border-white/10 bg-white/5 p-3'>
          {result.warnings?.length > 0 && (
            <div className='rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2'>
              {result.warnings.map((warning, index) => (
                <p key={index} className='text-[11px] leading-snug text-amber-100/90'>
                  ⚠️ {warning}
                </p>
              ))}
            </div>
          )}
          {result.suggestedSkills?.length > 0 ? (
            <div>
              <div className='mb-1.5 flex items-center justify-between gap-2'>
                <span className='text-[11px] font-bold uppercase tracking-widest text-white/50'>
                  ✨ Suggested skills (canonical)
                </span>
                <button
                  type='button'
                  onClick={() => {
                    mergeSkills(result.suggestedSkills)
                    toast.success('All suggested skills merged into the skill stack')
                  }}
                  className='cursor-pointer rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200 transition-all duration-200 hover:bg-emerald-500/30'
                >
                  ＋ Add All
                </button>
              </div>
              <div className='flex flex-wrap gap-1.5'>
                {result.suggestedSkills.map((skill) => (
                  <button
                    key={skill}
                    type='button'
                    onClick={() => {
                      mergeSkills([skill])
                      toast.success(`${skill} added to skill stack`)
                    }}
                    className={chipClasses}
                  >
                    + {skill}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className='text-[11px] text-white/45'>
              No new canonical skills detected beyond your existing stack.
            </p>
          )}
          {result.bullets?.length > 0 && (
            <p className='text-[11px] text-white/45'>
              ✓ {result.bullets.length} bullet(s) appended to the description above —
              review &amp; edit freely (nothing is persisted until you hit Save Vault).
            </p>
          )}
        </div>
      )}
    </div>
  )
}

export default ProjectIngestPanel