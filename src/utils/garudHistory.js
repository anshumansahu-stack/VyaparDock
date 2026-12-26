// Phase 6 (Task 6) — LINKED-LIST Garud action history stack with cascade
// undo/redo + bubble deletion, shared by /edit_resume (single-field
// refinements in the AICopilotBar drawer) and /quick_craft (JD auto-pick
// batches in the floating Garud dock drawer).
//
// Every completed Garud action is ONE doubly-linked state node:
//   { id, label, timestamp, beforeState, afterState, status }
// where status is "applied" | "undone". Nodes are stored CHRONOLOGICALLY
// (oldest first); the UI renders them newest-first as bubbles.
//
//   • Cascade Undo — undoAt(i) reverts the resume state to node i's
//     beforeState and marks node i AND every newer bubble above it "undone"
//     (visually dimmed, showing Redo).
//   • Cascade Redo — redoAt(j) restores node j's afterState and marks node j
//     AND every older "undone" bubble below it "applied" again.
//   • Bubble deletion — deleteAt(i):
//       – topmost (newest): the active state stays at the new topmost
//         bubble's afterState (or the recomputed active state when the
//         deleted bubble was already undone);
//       – bottommost (oldest): the earliest baseline becomes the next
//         bubble's beforeState (the chain splice below guarantees it);
//       – intermediate: the chain splices cleanly via
//         next.beforeState = prev.afterState so every later Undo/Redo stays
//         continuous with ZERO state gaps.
//   • maxHistoryLimit — default 10, parameterizable up to the 20-bubble
//     premium ceiling; the OLDEST node is evicted cleanly past the cap.
// ---------------------------------------------------------------------------

import { useCallback, useState } from 'react'

export const GARUD_HISTORY_DEFAULT_LIMIT = 10
export const GARUD_HISTORY_MAX_LIMIT = 20

// Clamp a requested history cap into [1, 20] (malformed → the 10 default).
export const clampHistoryLimit = (value) => {
  const numeric = Number(value)
  if (!Number.isFinite(numeric) || numeric < 1) return GARUD_HISTORY_DEFAULT_LIMIT
  return Math.min(Math.floor(numeric), GARUD_HISTORY_MAX_LIMIT)
}

// Mint ONE history node for a completed Garud action. `beforeState` /
// `afterState` are opaque payload snapshots (full form values in
// /edit_resume, { canvas, overlays } in /quick_craft) — this module never
// interprets them, so the same stack serves both workspaces.
export const createHistoryNode = ({ label, beforeState, afterState }) => ({
  id: `gh-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  label: String(label || 'Garud action').slice(0, 120),
  timestamp: new Date().toISOString(),
  beforeState,
  afterState,
  status: 'applied',
})

// Append a node (chronological order) and evict the OLDEST nodes past the
// per-user cap — a clean FIFO eviction, never a silent mid-chain splice.
export const appendHistoryNode = (nodes, node, maxHistoryLimit) => {
  const cap = clampHistoryLimit(maxHistoryLimit)
  const next = [...(Array.isArray(nodes) ? nodes : []), node]
  return next.length > cap ? next.slice(next.length - cap) : next
}

// The state implied by the CURRENT chain: the newest "applied" node's
// afterState; when every node is undone, the earliest baseline (the oldest
// node's beforeState) is the resume state.
export const activeStateFromNodes = (nodes) => {
  const list = Array.isArray(nodes) ? nodes : []
  for (let index = list.length - 1; index >= 0; index -= 1) {
    if (list[index].status === 'applied') return list[index].afterState
  }
  return list.length > 0 ? list[0].beforeState : null
}

// Cascade Undo from bubble i → { nodes, state }: node i + all newer nodes
// flip to "undone"; the resume state reverts to node i's beforeState.
export const cascadeUndo = (nodes, index) => {
  const list = Array.isArray(nodes) ? nodes : []
  if (!list[index]) return { nodes: list, state: null }
  const next = list.map((node, i) => (i >= index ? { ...node, status: 'undone' } : node))
  return { nodes: next, state: next[index].beforeState }
}

// Cascade Redo from undone bubble j → { nodes, state }: node j + every older
// "undone" node flips back to "applied"; the state restores node j's
// afterState.
export const cascadeRedo = (nodes, index) => {
  const list = Array.isArray(nodes) ? nodes : []
  if (!list[index]) return { nodes: list, state: null }
  const next = list.map((node, i) => (i <= index ? { ...node, status: 'applied' } : node))
  return { nodes: next, state: next[index].afterState }
}

// deleteBubble(i) — splice ONE node out of the chain (see the module header
// for the three positional cases). The returned `state` is the resume state
// the caller must restore (activeStateFromNodes keeps it gap-free in every
// case; the intermediate splice guarantees future cascades stay continuous).
export const deleteHistoryNode = (nodes, index) => {
  const list = Array.isArray(nodes) ? nodes : []
  const node = list[index]
  if (!node) return { nodes: list, state: activeStateFromNodes(list) }
  const isTopmost = index === list.length - 1
  const next = list.filter((_, i) => i !== index)
  if (next.length === 0) return { nodes: [], state: null }
  if (!isTopmost) {
    // Intermediate splice — close the gap: the following bubble's baseline
    // becomes the previous bubble's result, so Undo/Redo stay continuous.
    next[index] = { ...next[index], beforeState: list[index - 1].afterState }
  }
  // Topmost applied deletion → the new topmost afterState (activeStateFromNodes
  // resolves exactly that); a deletion of an already-undone bubble leaves the
  // recomputed active state untouched (the chain below it still defines it).
  return { nodes: next, state: activeStateFromNodes(next) }
}

// ---------------------------------------------------------------------------
// React hook wrapper — useState-backed, event-handler-safe (handlers read the
// current `nodes` closure; every mutator returns the state to restore).
// ---------------------------------------------------------------------------
export const useGarudHistory = (maxHistoryLimit = GARUD_HISTORY_DEFAULT_LIMIT) => {
  const [nodes, setNodes] = useState([])
  const cap = clampHistoryLimit(maxHistoryLimit)

  const append = useCallback(
    (node) => {
      setNodes((prev) => appendHistoryNode(prev, node, cap))
    },
    [cap]
  )

  const undoAt = useCallback(
    (index) => {
      const result = cascadeUndo(nodes, index)
      setNodes(result.nodes)
      return result.state
    },
    [nodes]
  )

  const redoAt = useCallback(
    (index) => {
      const result = cascadeRedo(nodes, index)
      setNodes(result.nodes)
      return result.state
    },
    [nodes]
  )

  const deleteAt = useCallback(
    (index) => {
      const result = deleteHistoryNode(nodes, index)
      setNodes(result.nodes)
      return result
    },
    [nodes]
  )

  const clear = useCallback(() => setNodes([]), [])

  return { nodes, append, undoAt, redoAt, deleteAt, clear, maxHistoryLimit: cap }
}