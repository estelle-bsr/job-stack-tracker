import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { CvPreview } from '../components/CvPreview'
import printStyles from '../styles/print-document.css?raw'
import type { DocKind } from './assistant'

/** Below this scale, text becomes too small to read comfortably. */
const MIN_SCALE_PERCENT = 70
const FULL_SCALE_PERCENT = 100
const STYLESHEET_TIMEOUT_MS = 3000
/** Safety net if the browser never sends "afterprint". */
const CLEANUP_TIMEOUT_MS = 60_000

export interface PrintResult {
  /** Scale applied to fit one page (1 = full size). */
  scale: number
  /** True if the document does not fit even at the minimum scale (the bottom is cut). */
  overflow: boolean
}

/**
 * Waits until a copied stylesheet is loaded, without blocking if it fails.
 * @param link - Stylesheet element.
 * @returns A promise resolved when loaded, failed or timed out.
 */
function stylesheetLoaded(link: HTMLLinkElement): Promise<void> {
  return new Promise((resolve) => {
    if (link.sheet) return resolve()
    link.addEventListener('load', () => resolve(), { once: true })
    link.addEventListener('error', () => resolve(), { once: true })
    setTimeout(resolve, STYLESHEET_TIMEOUT_MS)
  })
}

/**
 * Shrinks the content until it fits the page. Its layout width grows by 1/scale so that,
 * once scaled, it still spans the full printed width.
 * @param page - A4 page element.
 * @param content - Element to scale.
 * @returns The scale kept.
 */
function fitToPage(page: HTMLElement, content: HTMLElement): PrintResult {
  const pageStyle = getComputedStyle(page)
  const availableHeight = page.clientHeight - parseFloat(pageStyle.paddingTop) - parseFloat(pageStyle.paddingBottom)
  /**
   * @param scale - Candidate scale, between 0 and 1.
   * @returns True if the content fits the page at this scale.
   */
  const fitsAt = (scale: number): boolean => {
    content.style.setProperty('--fit-scale', String(scale))
    return content.offsetHeight * scale <= availableHeight
  }
  for (let percent = FULL_SCALE_PERCENT; percent >= MIN_SCALE_PERCENT; percent--) {
    if (fitsAt(percent / FULL_SCALE_PERCENT)) return { scale: percent / FULL_SCALE_PERCENT, overflow: false }
  }
  return { scale: MIN_SCALE_PERCENT / FULL_SCALE_PERCENT, overflow: true }
}

/**
 * Adds an invisible, empty page to the document, to print from.
 * @param title - Page title, used as the suggested PDF file name.
 * @returns The frame, its document and its window.
 * @throws Error if the browser refuses to create the frame.
 */
function createPrintFrame(title: string): { frame: HTMLIFrameElement; frameDocument: Document; frameWindow: Window } {
  const frame = document.createElement('iframe')
  frame.className = 'print-frame'
  frame.setAttribute('aria-hidden', 'true')
  document.body.appendChild(frame)
  const frameDocument = frame.contentDocument
  const frameWindow = frame.contentWindow
  if (!frameDocument || !frameWindow) {
    frame.remove()
    throw new Error('le navigateur a refusé de préparer la page')
  }
  frameDocument.open()
  frameDocument.write('<!doctype html><html lang="fr"><head><meta charset="utf-8"></head><body></body></html>')
  frameDocument.close()
  frameDocument.title = title
  return { frame, frameDocument, frameWindow }
}

/**
 * Copies the app styles (fonts, .cv-sheet) into the print page, then adds the print rules.
 * @param frameDocument - Document of the print frame.
 * @returns Promises resolved when each copied stylesheet has loaded.
 */
function copyStyles(frameDocument: Document): Promise<void>[] {
  const stylesheets: Promise<void>[] = []
  document.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
    const copy = frameDocument.importNode(node, true) as HTMLElement
    frameDocument.head.appendChild(copy)
    if (copy.tagName === 'LINK') stylesheets.push(stylesheetLoaded(copy as HTMLLinkElement))
  })
  const printStyleElement = frameDocument.createElement('style')
  printStyleElement.textContent = printStyles
  frameDocument.head.appendChild(printStyleElement)
  return stylesheets
}

/**
 * Opens the print dialog with the document alone on one A4 page ("Save as PDF" gives a PDF).
 * @param kind - 'cv' (Markdown) or 'letter' (plain text).
 * @param text - Document content.
 * @param title - Document title, used as the suggested PDF file name.
 * @returns The scale applied and whether the document still overflows.
 * @throws Error if the browser refuses to create the print frame.
 */
export async function printDocument(kind: DocKind, text: string, title: string): Promise<PrintResult> {
  const { frame, frameDocument, frameWindow } = createPrintFrame(title)
  const stylesheets = copyStyles(frameDocument)
  const root = createRoot(frameDocument.body)
  flushSync(() =>
    root.render(
      <div className={`a4-page ${kind}`}>
        <div className="fit-to-page">
          {kind === 'cv' ? <CvPreview markdown={text} /> : <div className="letter-sheet">{text.trim()}</div>}
        </div>
      </div>,
    ),
  )

  await Promise.all(stylesheets)
  await frameDocument.fonts.ready
  const result = fitToPage(
    frameDocument.querySelector('.a4-page') as HTMLElement,
    frameDocument.querySelector('.fit-to-page') as HTMLElement,
  )

  /** Removes the print iframe and its React tree. */
  const cleanup = () => {
    root.unmount()
    frame.remove()
  }
  frameWindow.addEventListener('afterprint', () => setTimeout(cleanup, 0), { once: true })
  frameWindow.focus()
  frameWindow.print()
  setTimeout(() => frame.isConnected && cleanup(), CLEANUP_TIMEOUT_MS)
  return result
}
