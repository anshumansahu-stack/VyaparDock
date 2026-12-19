// FINAL v2.1 — shared compact SweetAlert2 chrome for the app's confirmation
// dialogs ("Proceed to the Editor?", "Save this JD to Vault JD Storage?", the
// Save-Resume label prompt, "Almost there!"): 380px width, tight vertical
// padding, compact Freeman title — snappy, clutter-free popups. The verbose
// white summary bodies are gone from these dialogs by design; only essential
// warnings (e.g. the A4 overflow note) may render body text.
export const COMPACT_SWAL_WIDTH = '380px'

export const COMPACT_SWAL_CLASS = {
  popup: 'bg-moonwalker !p-4',
  title: 'font-[Freeman] !text-[22px] !leading-snug',
  htmlContainer: 'font-[Braah_One] !text-[13px]',
}