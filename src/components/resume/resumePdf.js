// ---------------------------------------------------------------------------
// VECTOR-PDF download helper — the single entry point behind every
// "Download PDF ↓" button. Renders <ResumePdfDocument /> through
// @react-pdf/renderer's pdf() and downloads the resulting BLOB directly via
// a transient <a download> click: a TRUE vector PDF with selectable,
// searchable, ATS/Karman-parseable text.
//
// Constraint contract: NO window.print(), NO print dialog, NO @media print
// capture, NO html2canvas/jspdf canvas rasterization — the old print-pipeline
// trigger chain (triggerPrint + the pre-print SweetAlert instruction modal)
// is fully retired from the download flow.
//
// Pure .js module (createElement, no JSX) exporting ONLY functions — the
// activeResumeStore.js house convention, react-refresh-quiet.
// ---------------------------------------------------------------------------
import { createElement } from 'react'
import { pdf } from '@react-pdf/renderer'
import ResumePdfDocument from './ResumePdfDocument'

/**
 * Generate the vector resume PDF blob and trigger the browser download.
 *
 * @param {object} resumeData   The live create_resume draft (flat 20-key schema
 *                              + optional imageUrl / sectionOrder).
 * @param {string} template     'classic' | 'modern' | 'minimal' (unknown → classic).
 * @param {Array<string>|null} sectionOrder  Optional explicit section order
 *                              (the Vault unit's persisted snapshot); null →
 *                              the per-template canonical order.
 * @param {string} fileName     Download filename (e.g. Ada_Lovelace_Resume.pdf).
 * @returns {Promise<Blob>}     The generated PDF blob.
 */
export const downloadVectorResumePdf = async (resumeData, template, sectionOrder, fileName) => {
  const blob = await pdf(
    createElement(ResumePdfDocument, {
      resumeData: resumeData && typeof resumeData === 'object' ? resumeData : {},
      template: template || 'classic',
      sectionOrder: Array.isArray(sectionOrder) ? sectionOrder : null,
    }),
  ).toBlob()

  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName || 'Resume.pdf'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  // Revoke lazily — some browsers cancel the download if the object URL dies
  // before the click is fully processed.
  setTimeout(() => URL.revokeObjectURL(url), 10000)
  return blob
}