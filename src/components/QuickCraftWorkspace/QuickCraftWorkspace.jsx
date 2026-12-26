// Subphase 2D/2E-polish — QuickCraft split-screen workspace (/quick_craft):
// 1/3 Master Vault palette (TAP-TO-DROP bubbles — one click appends, a second
// click removes, live counters, 8 section colors) + 2/3 live A4 canvas (real
// v1 Page/DataContext preview with smooth internal scrolling) with the
// toolbar (page-overflow badge, 3-template selector, bounded 5-step
// undo/redo, Clear Canvas, Proceed-to-Editor handoff).
// Phase 2 (Task 3) — ALL inline/scattered Garud AI entries (the palette's top
// "Garud AI — JD Auto-Pick" card + the toolbar Garud button) are REPLACED by
// the unified FLOATING Garud button (FloatingGarudDock — the same 🦅 orb +
// drawer contract as /edit_resume): the dock opens the (intact) Enter-JD
// modal, spins a progress ring around the orb while the JD processes (with
// the live elapsed timer + "Slow network detected" slow-buffer feedback), and
// its drawer hosts the unread notification inbox where auto-pick results
// (blank-section backfills, skips, fallback notes) are reviewed instead of
// firing blocking minimum-threshold toasts.
// The handoff writes the assembled canonical create_resume draft (+ template +
// optional single image) to the one-time QuickCraft storage channel that
// CreateResume consumes on mount — the stale "Load previous progress?" dialog
// never fires for a handoff arrival.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { toast } from 'react-toastify'
import Swal from 'sweetalert2'
import { useAuth } from '../Auth/AuthContext'
import { useSaveResumeToVault } from '../Vault/useSaveResumeToVault'
import {
  QUICKCRAFT_HANDOFF_STORAGE_KEY,
  QUICKCRAFT_RESUME_STORAGE_KEY,
} from '../Create_Resume/FormEntry/FEComponents/aiDraftUtils'
import { setActiveResume } from '../Vault/activeResumeStore'
import { COMPACT_SWAL_CLASS, COMPACT_SWAL_WIDTH } from '../../swalCompact'
import {
  QUICK_CRAFT_SECTIONS,
  QUICK_CRAFT_TEMPLATES,
  assembleDraft,
  buildVaultBubbles,
  currentCanvasIds,
  deriveSectionOrder,
  emptyCanvas,
  emptyOverlays,
  missingMinimumSections,
  rebuildCanvasFromDraft,
  templateAllowsImage,
} from './canvasModel'
import GarudAutoSelectModal from './GarudAutoSelectModal'
import QuickCraftCanvas from './QuickCraftCanvas'
import QuickCraftPalette from './QuickCraftPalette'
// Phase 2 (Task 3) — the unified floating Garud button + notification drawer
// (the single Garud entry point on /quick_craft) + the shared notification
// inbox store (auto-pick results ride it instead of blocking toasts).
import FloatingGarudDock from '../common/FloatingGarudDock'
import { pushGarudNotification } from '../../utils/garudNotifications'
// Phase 6 (Task 6) — the linked-list Garud action history (auto-pick batches
// as doubly-linked state nodes with cascade Undo/Redo + bubble deletion,
// rendered inside the floating Garud drawer).
import GarudActionHistory from '../common/GarudActionHistory'
import {
  GARUD_HISTORY_DEFAULT_LIMIT,
  createHistoryNode,
  useGarudHistory,
} from '../../utils/garudHistory'

const PAGE_CLASS =
  'min-h-[calc(100vh-5rem)] w-full bg-gradient-to-br from-[#0f2027] via-[#203a43] to-[#2c5364]'

const QuickCraftWorkspace = () => {
  const { user, vault, authStatus, refreshVault } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // Purification (Task 2) — one-shot consumption of the TWO-WAY canvas-load
  // channel (editor "← Back to QuickCraft" return handoff / Vault Resume
  // Storage "Load into QuickCraft →") DIRECTLY FROM ROUTER STATE — the
  // sessionStorage channel (and its "browser storage is not accessible"
  // failure mode) is GONE: saved-resume state hydrates from the navigation
  // state / Vault context, never from browser storage. Read EXACTLY once per
  // fiber during render (the StrictMode double-render sees the populated
  // ref); the rebuild itself waits for the vault (async auth).
  const canvasLoadRef = useRef(undefined)
  if (canvasLoadRef.current === undefined) {
    const payload = location.state?.loadResume
    canvasLoadRef.current = payload && typeof payload === 'object' ? payload : null
  }

  // Bounded 5-step undo/redo board — ONE state object keeps the updaters pure
  // (StrictMode-safe). Any new action clears the redo branch. `overlays`
  // (Purification) carries the manual editor edits that survive round trips:
  // edits (placed-entry content replacements), added (editor-created entries)
  // and the personal-details override.
  // Phase 6 (Task 6) — `past`/`future` are no longer destructured here (the
  // standalone toolbar Undo/Redo flags are gone); the manual board still
  // carries them internally for Ctrl+Z / Ctrl+Y via the setBoard updaters.
  const [{ canvas, overlays }, setBoard] = useState(() => ({
    canvas: emptyCanvas(),
    past: [],
    future: [],
    overlays: emptyOverlays(),
  }))
  const [template, setTemplate] = useState('classic')
  const [garudOpen, setGarudOpen] = useState(false)
  // FINAL v2.1 — in-flight auto-select flag: while a JD is being processed
  // every Garud re-entry point + Save/Proceed/Clear stay locked until the
  // selection populates the canvas. Phase 6 (Task 5) — the RING / elapsed
  // counter / slow-network label / Stop ■ are no longer driven from here:
  // the floating dock reads the GLOBAL telemetry store (the modal's tracked
  // request registers itself there); this flag is the lock signal only.
  const [garudProcessing, setGarudProcessing] = useState(false)
  const openGarudModal = () => {
    if (garudProcessing) return
    setGarudOpen(true)
  }
  const handleGarudProcessing = useCallback((processing) => {
    setGarudProcessing(processing)
  }, [])
  // Phase 6 (Task 6) — LINKED-LIST Garud action history: every completed JD
  // auto-pick batch is ONE doubly-linked state node ({ canvas, overlays }
  // before/after snapshots) rendered as a bubble INSIDE the floating Garud
  // drawer with cascade Undo / Redo / delete controls (the standalone
  // toolbar ↶/↷ buttons are GONE — Ctrl+Z still steps the manual-edit board).
  const garudHistory = useGarudHistory(GARUD_HISTORY_DEFAULT_LIMIT)
  const { append: appendGarudHistory } = garudHistory
  // Restore a history node's state onto the canvas board (history moves
  // re-baseline the manual board — the Garud chain owns undo from here).
  const restoreHistoryState = useCallback((state) => {
    if (!state || !state.canvas) return
    setBoard({ canvas: state.canvas, past: [], future: [], overlays: state.overlays || emptyOverlays() })
  }, [])
  const handleHistoryUndo = useCallback((index) => {
    const state = garudHistory.undoAt(index)
    restoreHistoryState(state)
    toast.info('Garud action undone')
  }, [garudHistory, restoreHistoryState])
  const handleHistoryRedo = useCallback((index) => {
    const state = garudHistory.redoAt(index)
    restoreHistoryState(state)
    toast.success('Garud action re-applied')
  }, [garudHistory, restoreHistoryState])
  const handleHistoryDelete = useCallback((index) => {
    const { state } = garudHistory.deleteAt(index)
    restoreHistoryState(state)
    toast.info('History bubble deleted')
  }, [garudHistory, restoreHistoryState])
  const [highlightMissing, setHighlightMissing] = useState(false)
  const [pageCount, setPageCount] = useState(1)
  const sheetWrapRef = useRef(null)
  const imageInputRef = useRef(null)
  const jdPromptLatch = useRef(false)

  const { bubblesBySection, allById } = useMemo(() => buildVaultBubbles(vault), [vault])
  // Purification — the assembled draft layers the manual-edit overlays
  // (edits / added / personal) over the vault-backed entries, so manual
  // editor edits survive every QuickCraft <-> Editor round trip.
  const draft = useMemo(
    () => assembleDraft(canvas, vault, template, overlays),
    [canvas, vault, template, overlays]
  )

  // FINAL v2 — the Garud modal's saved-JD dropdown feeds off the vault's
  // savedJDs bucket; "Build in QuickCraft →" from Vault JD Storage hands the
  // JD over via router state ({ jd }) and prefills the modal textarea.
  const savedJDs = Array.isArray(vault?.savedJDs) ? vault.savedJDs : []
  const initialJD = typeof location.state?.jd === 'string' ? location.state.jd : ''

  // Purification — toolbar SAVE / SAVE AS with atomic file semantics: with an
  // open resumeId (the active session store) SAVE PUTs that exact unit IN
  // PLACE ("Saved [title]" toast — never a duplicate clone); with no open
  // file SAVE prompts for a filename and POSTs a new unit. SAVE AS always
  // creates an independent copy and switches the session to it. Guardrail:
  // locked while Garud AI is processing a JD.
  const { saveResume, saving: savingResume } = useSaveResumeToVault()
  const savePayload = () => ({
    resumeData: draft,
    template,
    profileImage: canvas.image && templateAllowsImage(template) ? canvas.image : '',
    sectionOrder: deriveSectionOrder(draft),
  })
  const handleSaveResume = () => {
    if (garudProcessing) return
    saveResume({ ...savePayload(), mode: 'save' })
  }
  const handleSaveAsResume = () => {
    if (garudProcessing) return
    saveResume({ ...savePayload(), mode: 'save-as' })
  }

  const commit = useCallback((nextCanvas, nextOverlays) => {
    setBoard((state) => ({
      canvas: nextCanvas,
      past: [...state.past, state.canvas].slice(-5),
      future: [],
      // Overlays ride along unchanged unless the caller supplies a patch
      // (removing a placed entry drops its manual-edit overlay).
      overlays: nextOverlays || state.overlays,
    }))
    setHighlightMissing(false)
  }, [])

  // Purification — apply the one-shot canvas-load handoff (editor return /
  // saved-resume load) as soon as the vault is available (async auth). The
  // queueMicrotask deferral keeps the setState out of the effect body — the
  // established house pattern (the JD-prompt effect above).
  const canvasLoadAppliedRef = useRef(false)
  useEffect(() => {
    if (canvasLoadAppliedRef.current || !vault) return
    canvasLoadAppliedRef.current = true
    const handoff = canvasLoadRef.current
    if (!handoff || !handoff.draft || typeof handoff.draft !== 'object') return
    const { canvas: rebuiltCanvas, overlays: rebuiltOverlays } = rebuildCanvasFromDraft(
      vault,
      handoff.draft,
      handoff.canvas
    )
    const handoffTemplate =
      typeof handoff.template === 'string' &&
      QUICK_CRAFT_TEMPLATES.some((tpl) => tpl.id === handoff.template)
        ? handoff.template
        : null
    const handoffImage = typeof handoff.image === 'string' ? handoff.image : ''
    if (handoffImage && templateAllowsImage(handoffTemplate || template)) {
      rebuiltCanvas.image = handoffImage
    }
    queueMicrotask(() => {
      setBoard({ canvas: rebuiltCanvas, past: [], future: [], overlays: rebuiltOverlays })
      if (handoffTemplate) setTemplate(handoffTemplate)
      // Purification — the loaded unit's atomic resumeId + title become the
      // ACTIVE file session (module store), so saving from /quick_craft or
      // /create_resume updates the SAME unit across the handoffs.
      if (handoff.resumeId) {
        setActiveResume({ resumeId: handoff.resumeId, title: handoff.title || '' })
      }
      toast.success(
        handoff.source === 'saved-resume'
          ? 'Saved resume loaded onto the QuickCraft canvas — bubbles synced'
          : 'Editor state returned to QuickCraft — manual edits preserved'
      )
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vault])

  const undo = useCallback(() => {
    setBoard((state) => {
      if (!state.past.length) return state
      const previous = state.past[state.past.length - 1]
      return {
        canvas: previous,
        past: state.past.slice(0, -1),
        future: [state.canvas, ...state.future].slice(0, 5),
      }
    })
  }, [])

  const redo = useCallback(() => {
    setBoard((state) => {
      if (!state.future.length) return state
      const [next, ...rest] = state.future
      return {
        canvas: next,
        past: [...state.past, state.canvas].slice(-5),
        future: rest,
      }
    })
  }, [])

  // Ctrl+Z / Ctrl+Y (+ Shift+Z) — skipped while typing in a field (native undo).
  useEffect(() => {
    const handleKeyDown = (event) => {
      const activeTag = document.activeElement?.tagName
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return
      if (!(event.ctrlKey || event.metaKey)) return
      const key = event.key.toLowerCase()
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault()
        undo()
      } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
        event.preventDefault()
        redo()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [undo, redo])

  // Optional JD prompt on entering QuickCraft — auto-opens the Garud modal ONCE
  // per mount (ref latch, StrictMode-proof; queueMicrotask keeps the setState
  // out of the effect body). Dismissible + re-openable from the toolbar.
  useEffect(() => {
    if (jdPromptLatch.current || authStatus !== 'authenticated' || !vault) return
    jdPromptLatch.current = true
    queueMicrotask(() => setGarudOpen(true))
  }, [authStatus, vault])

  // Page-overflow measurement — the A4 sheet's scrollHeight vs one A4 page
  // height (rAF callback so the setState stays out of the effect body).
  // FINAL v2.1: the sheet now renders at FULL natural height (no aspect-box
  // clipping), so one page's height is derived from the sheet's own rendered
  // width (794:1123 @96dpi) instead of a locked wrapper box.
  const measureKey = useMemo(() => JSON.stringify(draft), [draft])
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const wrap = sheetWrapRef.current
      if (!wrap) return
      const sheet = wrap.querySelector('.papertoprint')
      if (!sheet) return
      const sheetWidth = sheet.clientWidth || wrap.clientWidth
      const pageHeight = sheetWidth * (1123 / 794)
      if (!pageHeight) return
      setPageCount(Math.max(1, Math.ceil(sheet.scrollHeight / pageHeight)))
    })
    return () => cancelAnimationFrame(frame)
  }, [measureKey, template])

  // --- Canvas mutations (every placement/reorder/remove commits ONE undoable step) ---

  const addBubble = useCallback((bubble) => {
    if (!bubble?.id) return false
    // Mandatory Personal Details gate (the header initializes first).
    if (bubble.section !== 'personalDetails' && (canvas.personalDetails || []).length === 0) {
      toast.warning('Tap Personal Details first to initialize your resume header', {
        toastId: 'qc-gate',
      })
      return false
    }
    const section = QUICK_CRAFT_SECTIONS.find((s) => s.key === bubble.section)
    if (!section) return false
    const placed = canvas[section.key] || []
    if (placed.includes(bubble.id)) return false
    if (placed.length >= section.max) {
      toast.warning(`${section.title} is full (max ${section.max} per resume)`, {
        toastId: `qc-cap-${section.key}`,
      })
      return false
    }
    commit({ ...canvas, [section.key]: [...placed, bubble.id] })
    return true
  }, [canvas, commit])

  const removePlaced = (sectionKey, id) => {
    const next = { ...canvas, [sectionKey]: (canvas[sectionKey] || []).filter((x) => x !== id) }
    // Purification — dropping a placed entry also drops its manual-edit
    // overlay (re-adding the bubble restores the pristine vault content).
    let nextOverlays = overlays
    if (overlays.edits?.[sectionKey]?.[id]) {
      const edits = { ...overlays.edits, [sectionKey]: { ...overlays.edits[sectionKey] } }
      delete edits[sectionKey][id]
      nextOverlays = { ...overlays, edits }
    }
    commit(next, nextOverlays)
  }

  // Purification — remove an editor-added (non-vault) overlay entry.
  const removeAdded = (sectionKey, index) => {
    const remaining = (overlays.added?.[sectionKey] || []).filter((_, i) => i !== index)
    const added = { ...overlays.added }
    if (remaining.length) added[sectionKey] = remaining
    else delete added[sectionKey]
    commit(canvas, { ...overlays, added })
  }

  const movePlaced = (sectionKey, id, direction) => {
    const list = [...(canvas[sectionKey] || [])]
    const from = list.indexOf(id)
    const to = from + direction
    if (from === -1 || to < 0 || to >= list.length) return
    ;[list[from], list[to]] = [list[to], list[from]]
    commit({ ...canvas, [sectionKey]: list })
  }

  // Tap-to-Drop — ONE click/tap toggles a bubble: an unplaced bubble is
  // appended to the canvas (the Personal Details gate + strict caps are
  // enforced by addBubble), a placed bubble is removed (the manifest tray's
  // ✕ does the same). Both directions commit exactly ONE undoable step.
  const toggleBubble = (bubble) => {
    if (!bubble?.id) return
    if ((canvas[bubble.section] || []).includes(bubble.id)) {
      removePlaced(bubble.section, bubble.id)
      return
    }
    addBubble(bubble)
  }

  const handleImageFile = (event) => {
    const file = event.target.files?.[0]
    event.target.value = '' // allow re-selecting the same file
    if (!file) return
    if (!/^image\//.test(file.type)) {
      toast.error('Choose an image file (photo or college logo).')
      return
    }
    if (!templateAllowsImage(template)) {
      toast.error('Image slot unavailable on center-aligned template.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = String(reader.result || '')
      if (!dataUrl.startsWith('data:image/')) {
        toast.error('Could not read that image.')
        return
      }
      // Max 1 per resume — a new upload REPLACES the previous image in one step.
      commit({ ...canvas, image: dataUrl })
      toast.success('Header image placed (max 1 per resume)')
    }
    reader.onerror = () => toast.error('Could not read that image file.')
    reader.readAsDataURL(file)
  }

  const removeImage = () => commit({ ...canvas, image: null })

  // Garud auto-pick result → ONE undoable canvas step. Canonical section order
  // (Personal Details first) keeps the gate satisfied; caps/dupes/gate are
  // re-checked client-side as a belt-and-braces mirror of the backend pruning.
  const applyGarudSelection = useCallback((selectedIds) => {
    let next = { ...canvas }
    let added = 0
    let skipped = 0
    let gateBlocked = false
    for (const section of QUICK_CRAFT_SECTIONS) {
      for (const id of selectedIds?.[section.key] || []) {
        const bubble = allById[id]
        if (!bubble) {
          skipped += 1
          continue
        }
        if (section.key !== 'personalDetails' && (next.personalDetails || []).length === 0) {
          gateBlocked = true
          skipped += 1
          continue
        }
        const placed = next[section.key] || []
        if (placed.includes(bubble.id) || placed.length >= section.max) {
          skipped += 1
          continue
        }
        next = { ...next, [section.key]: [...placed, bubble.id] }
        added += 1
      }
    }
    if (gateBlocked) {
      // Phase 2 (Task 3) — the gate notice rides the floating-Garud drawer's
      // unread inbox instead of a blocking toast.
      pushGarudNotification({
        title: 'Garud auto-pick — Personal Details gate',
        body: 'Tap Personal Details first to initialize your resume header — the skipped selections stay in the drawer for review.',
        tone: 'warn',
      })
    }
    if (added) {
      // Phase 6 (Task 6) — the completed batch becomes ONE doubly-linked
      // history node ({ canvas, overlays } before/after) rendered as a
      // cascade-undoable bubble inside the floating Garud drawer.
      appendGarudHistory(
        createHistoryNode({
          label: 'Garud JD Auto-Pick',
          beforeState: { canvas, overlays },
          afterState: { canvas: next, overlays },
        })
      )
      commit(next)
    }
    // FINAL v2.1 — the ONE tiny confirmation toast (the giant matchSummary
    // paragraph toast is gone from the modal; the populated canvas speaks for
    // itself). Phase 2 (Task 3) — the skip/gate notes ride the drawer inbox.
    if (added) toast.success('Garud auto-picked matching vault items')
    if (skipped) {
      pushGarudNotification({
        title: `Garud auto-pick — ${skipped} entr(y/ies) skipped`,
        body: 'Section caps, the Personal Details gate or already-placed entries blocked them — review the canvas; tap a placed bubble to remove it.',
        tone: 'info',
      })
    }
  }, [canvas, overlays, allById, commit, appendGarudHistory])

  const clearCanvas = () => {
    // Guardrail: locked while Garud AI is processing a JD.
    if (garudProcessing) return
    // Purification — a full clear also wipes the manual-edit overlays (the
    // vault itself is never touched; Ctrl+Z restores both via the board).
    commit(emptyCanvas(), emptyOverlays())
    toast.info('Canvas cleared — Ctrl+Z to undo')
  }

  // --- Proceed to Editor: minimums gate → SweetAlert summary → handoff ---
  const handleProceed = async () => {
    // Guardrail: locked while Garud AI is processing a JD.
    if (garudProcessing) return
    const missing = missingMinimumSections(canvas)
    if (missing.length) {
      setHighlightMissing(true)
      await Swal.fire({
        title: '<strong>Almost there!</strong>',
        html:
          `Add at least one entry to: <b>${missing.join(', ')}</b>.<br/>` +
          `<span style='font-size:0.85em;opacity:0.7'>Missing sections are highlighted in the palette.</span>`,
        icon: 'warning',
        color: 'white',
        width: COMPACT_SWAL_WIDTH,
        customClass: COMPACT_SWAL_CLASS,
        confirmButtonText: '<b>Got it!</b>',
        confirmButtonColor: '#e11d48',
      })
      return
    }
    // FINAL v2.1 — compact dialog: NO white summary body (the per-section
    // counts + template list are gone). The ONLY body text is the yellow
    // overflow warning, and only when the resume exceeds one A4 page — a
    // 1-page resume shows just the title + the two action buttons.
    const result = await Swal.fire({
      title: '<strong>Proceed to the Editor?</strong>',
      html:
        pageCount > 1
          ? `<p style='color:#fbbf24;font-size:0.85em;text-align:center'>⚠️ The resume overflows to ${pageCount} A4 pages — you can still proceed and trim in the editor.</p>`
          : '',
      icon: 'question',
      color: 'white',
      showCancelButton: true,
      width: COMPACT_SWAL_WIDTH,
      customClass: COMPACT_SWAL_CLASS,
      confirmButtonText: '<b>⟶ Open in Manual Builder</b>',
      cancelButtonText: '<b>Stay in QuickCraft</b>',
    })
    if (!result.isConfirmed) return
    try {
      // Purification — the canvas id map (per-section vault ids, image
      // EXCLUDED — it rides the dedicated `image` key) travels with the
      // handoff so the editor's "← Back to QuickCraft" can restore the exact
      // placement + section order 1:1. The editor ignores unknown keys.
      const canvasIdMap = {}
      for (const section of QUICK_CRAFT_SECTIONS) {
        canvasIdMap[section.key] = canvas[section.key] || []
      }
      sessionStorage.setItem(
        QUICKCRAFT_RESUME_STORAGE_KEY,
        JSON.stringify({
          draft,
          template,
          image: canvas.image && templateAllowsImage(template) ? canvas.image : '',
          canvas: canvasIdMap,
        }),
      )
      sessionStorage.setItem(QUICKCRAFT_HANDOFF_STORAGE_KEY, '1')
    } catch {
      // Storage unavailable — the builder's blank-hydration path takes over.
    }
    // Phase 1 — /edit_resume is the canonical builder route (the legacy
    // /create_resume keeps resolving via the <Navigate replace> redirect).
    navigate('/edit_resume')
  }

  // --- Auth gating states (guest → sign-in CTA; no vault → reload CTA) ---
  if (authStatus === 'loading') {
    return (
      <div className={`${PAGE_CLASS} flex items-center justify-center px-6`}>
        <div className='w-full max-w-md rounded-3xl border border-white/10 bg-slate-900/80 p-8 text-center backdrop-blur-md'>
          <p className='animate-pulse font-[Poppins] text-lg font-bold text-white/70'>
            Loading QuickCraft…
          </p>
        </div>
      </div>
    )
  }

  if (authStatus === 'guest' || !user) {
    return (
      <div className={`${PAGE_CLASS} flex items-center justify-center px-6`}>
        <div className='max-w-md rounded-3xl border border-white/10 bg-slate-900/80 p-8 text-center backdrop-blur-md'>
          <p className='text-4xl' aria-hidden='true'>⚡</p>
          <h1 className='mt-3 font-[Poppins] text-xl font-bold text-white'>
            QuickCraft needs your Master Vault
          </h1>
          <p className='mt-2 text-sm leading-relaxed text-white/55'>
            Sign in with Google from the navbar — QuickCraft builds your resume
            visually from the entries saved in your Master Profile Vault.
          </p>
          <Link
            to='/vault'
            className='mt-4 inline-block rounded-full border border-indigo-300/50 bg-indigo-500/25 px-5 py-2 text-xs font-bold text-indigo-100 transition-all hover:bg-indigo-500/40'
          >
            Open the Master Vault →
          </Link>
        </div>
      </div>
    )
  }

  if (!vault) {
    return (
      <div className={`${PAGE_CLASS} flex items-center justify-center px-6`}>
        <div className='max-w-md rounded-3xl border border-white/10 bg-slate-900/80 p-8 text-center backdrop-blur-md'>
          <p className='text-4xl' aria-hidden='true'>🗄️</p>
          <h1 className='mt-3 font-[Poppins] text-xl font-bold text-white'>
            No Master Vault loaded
          </h1>
          <p className='mt-2 text-sm leading-relaxed text-white/55'>
            Your vault hasn't loaded yet (or is empty). Reload it, or add
            entries in the Master Vault first.
          </p>
          <div className='mt-4 flex flex-wrap justify-center gap-2'>
            <button
              type='button'
              onClick={() => refreshVault?.()}
              className='cursor-pointer rounded-full border border-indigo-300/50 bg-indigo-500/25 px-5 py-2 text-xs font-bold text-indigo-100 transition-all hover:bg-indigo-500/40'
            >
              ↻ Reload Vault
            </button>
            <Link
              to='/vault'
              className='rounded-full border border-white/15 bg-white/5 px-5 py-2 text-xs font-bold text-white/70 transition-all hover:bg-white/10 hover:text-white'
            >
              Open Master Vault →
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // Phase 6 (Task 6) — the standalone canUndo/canRedo toolbar flags are GONE:
  // undo/redo now live as cascade controls INSIDE the floating Garud drawer's
  // action-history bubbles (Ctrl+Z / Ctrl+Y still step the manual board).

  // --- Split-screen workspace: 1/3 palette + 2/3 canvas ---
  // FINAL v2.1 — viewport-fitted layout: on desktop the whole workspace locks
  // to the height remaining below the navbar (lg:h-[calc(100vh-5rem)] +
  // overflow-hidden — matching the app's established navbar offset), so there
  // is ZERO outer page scrolling and no dead space below the panels. The left
  // column scrolls its own bubble list (h-full min-h-0 overflow-y-auto inside
  // QuickCraftPalette); the right column is a fixed toolbar + flex-1 scrollable
  // A4 canvas (see QuickCraftCanvas). Mobile keeps the natural stacked flow.
  return (
    <div className={`${PAGE_CLASS} flex flex-col lg:h-[calc(100vh-5rem)] lg:overflow-hidden`}>
      <div className='flex w-full flex-1 flex-col gap-4 px-4 py-4 lg:min-h-0 lg:flex-row lg:px-6'>
        {/* Left column (w-1/3 on desktop) — tap-to-drop Master Vault bubbles */}
        <aside className='w-full lg:w-1/3 lg:h-full lg:min-h-0'>
          <QuickCraftPalette
            bubblesBySection={bubblesBySection}
            canvas={canvas}
            template={template}
            highlightMissing={highlightMissing}
            onToggleBubble={toggleBubble}
            onImageFile={handleImageFile}
            onRemoveImage={removeImage}
            imageInputRef={imageInputRef}
          />
        </aside>

        {/* Right column (w-2/3 on desktop) — FINAL v2.1: the ENTIRE column is
            the vertical scroll container (overflow-y-auto h-full min-h-0).
            Inside it: a sticky toolbar, the FULL-height unclipped A4 sheet
            (multi-page content extends the sheet naturally), and the Section
            Order / Reorder pane directly below the page — one natural scroll. */}
        <main className='no-scrollbar w-full lg:w-2/3 lg:h-full lg:min-h-0 lg:overflow-y-auto'>
          <QuickCraftCanvas
            canvas={canvas}
            draft={draft}
            allById={allById}
            template={template}
            overlays={overlays}
            pageCount={pageCount}
            sheetWrapRef={sheetWrapRef}
            onTemplateChange={setTemplate}
            onClear={clearCanvas}
            onProceed={handleProceed}
            onSaveResume={handleSaveResume}
            onSaveAsResume={handleSaveAsResume}
            savingResume={savingResume}
            garudBusy={garudProcessing}
            onRemovePlaced={removePlaced}
            onRemoveAdded={removeAdded}
            onMovePlaced={movePlaced}
          />
        </main>
      </div>

      {/* Phase 2 (Task 3) — the unified FLOATING Garud button + drawer: the
          single Garud entry point on /quick_craft. The progress ring spins
          around the orb while the JD processes (live elapsed timer + the
          "Slow network detected — retrying with Garud (Ns)..." slow-buffer
          state with Keep Waiting / Cancel past 20s); the drawer hosts the
          JD Auto-Pick trigger + the unread notification inbox. */}
      <FloatingGarudDock
        onAutoPick={openGarudModal}
        autoPickHint='Paste a JD (or pick a saved one) — Garud fills your canvas with the best-matching vault entries.'
      >
        {/* Phase 6 (Task 6) — the linked-list Garud action history INSIDE the
            drawer: every completed JD auto-pick batch is a bubble with its
            own cascade Undo / Redo / delete controls (newest on top; undone
            bubbles dim + show Redo). */}
        <GarudActionHistory
          nodes={garudHistory.nodes}
          onUndo={handleHistoryUndo}
          onRedo={handleHistoryRedo}
          onDelete={handleHistoryDelete}
          emptyHint='Completed Garud JD auto-picks appear here as bubbles — each one carries its own Undo / Redo / delete controls.'
        />
      </FloatingGarudDock>

      {/* ✨ Garud JD Auto-Pick modal (auto-opens once on entry; re-openable
          from the floating Garud dock — Phase 2 Task 3). */}
      <GarudAutoSelectModal
        open={garudOpen}
        onClose={() => setGarudOpen(false)}
        vault={vault}
        currentCanvasIds={currentCanvasIds(canvas)}
        onApply={applyGarudSelection}
        onProcessingChange={handleGarudProcessing}
        savedJDs={savedJDs}
        initialJD={initialJD}
      />
    </div>
  )
}

export default QuickCraftWorkspace