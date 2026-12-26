// Phase 6 (Task 6) — the Garud ACTION HISTORY bubble stack rendered INSIDE
// the floating Garud drawer (AICopilotBar popover on /edit_resume,
// FloatingGarudDock drawer on /quick_craft). The standalone Undo/Redo toolbar
// buttons are GONE — every completed Garud action bubble carries its OWN
// cascade controls:
//
//   • applied bubble   → ↶ Undo (cascade: this bubble + everything newer
//     flip to undone/dimmed) + 🗑 delete;
//   • undone bubble    → ↷ Redo (cascade: this bubble + every older undone
//     bubble flip back to applied) + 🗑 delete.
//
// Bubbles render NEWEST-FIRST (the newest action sits on top). Deletion is
// chain-splicing (see utils/garudHistory.js deleteHistoryNode) — the stack
// holds up to maxHistoryLimit bubbles (default 10, 20-bubble premium ceiling)
// with clean oldest-first eviction.
//
// Props:
//   nodes          — chronological history nodes (useGarudHistory().nodes);
//   onUndo(index)  — cascade-undo bubble i; returns the state to restore;
//   onRedo(index)  — cascade-redo bubble j; returns the state to restore;
//   onDelete(index)— delete bubble i; returns { nodes, state } to restore;
//   emptyHint      — copy shown while the stack is empty.
// Localized timestamp for a bubble ("" for a malformed stamp).
const formatWhen = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString()
}

const GarudActionHistory = ({ nodes, onUndo, onRedo, onDelete, emptyHint }) => {
  const list = Array.isArray(nodes) ? nodes : []
  // Newest-first rendering; indices map back onto the chronological chain.
  const ordered = list
    .map((node, index) => ({ node, index }))
    .reverse()

  return (
    <div className='rounded-xl border border-white/10 bg-white/5 p-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <span className='text-[11px] font-bold uppercase tracking-widest text-white/50'>
          {`🧾 Garud Action History${list.length > 0 ? ` — ${list.length}` : ''}`}
        </span>
      </div>
      {list.length === 0 ? (
        <p className='mt-2 text-[11px] leading-snug text-white/40'>
          {emptyHint ||
            'Completed Garud actions appear here as bubbles — each one carries its own Undo / Redo / delete controls.'}
        </p>
      ) : (
        <div className='mt-2 flex max-h-64 flex-col gap-1.5 overflow-y-auto no-scrollbar'>
          {ordered.map(({ node, index }) => {
            const undone = node.status === 'undone'
            return (
              <div
                key={node.id}
                className={
                  'flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition-all duration-200 ' +
                  (undone
                    ? 'border-white/10 bg-slate-950/40 opacity-55 saturate-50'
                    : 'border-teal-400/25 bg-slate-950/40')
                }
              >
                <span className='min-w-0 flex-1'>
                  <span
                    className={
                      'block truncate text-[11px] font-bold ' +
                      (undone ? 'text-white/45 line-through' : 'text-teal-100')
                    }
                    title={node.label}
                  >
                    {undone ? '↩︎ ' : '✓ '}
                    {node.label}
                  </span>
                  <span className='block text-[10px] uppercase tracking-wider text-white/40'>
                    {formatWhen(node.timestamp)} · {undone ? 'undone' : 'applied'}
                  </span>
                </span>
                <span className='flex shrink-0 items-center gap-1.5'>
                  {undone ? (
                    <button
                      type='button'
                      onClick={() => onRedo?.(index)}
                      title='Cascade Redo — restore this action and every older undone action below it'
                      aria-label={`Redo: ${node.label}`}
                      className='cursor-pointer rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200 transition-all hover:bg-emerald-500/35'
                    >
                      ↷ Redo
                    </button>
                  ) : (
                    <button
                      type='button'
                      onClick={() => onUndo?.(index)}
                      title='Cascade Undo — revert this action and every newer action above it'
                      aria-label={`Undo: ${node.label}`}
                      className='cursor-pointer rounded-full border border-indigo-400/50 bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-200 transition-all hover:bg-indigo-500/35'
                    >
                      ↶ Undo
                    </button>
                  )}
                  <button
                    type='button'
                    onClick={() => onDelete?.(index)}
                    title='Delete this bubble from the history chain (state stays gap-free)'
                    aria-label={`Delete bubble: ${node.label}`}
                    className='cursor-pointer rounded-full border border-rose-400/40 bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 transition-all hover:bg-rose-500/30'
                  >
                    🗑
                  </button>
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default GarudActionHistory