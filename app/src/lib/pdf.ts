import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

/** Vertical gap (PDF units) above which two text items are on different lines. */
const LINE_BREAK_THRESHOLD = 2
/** Index of the vertical position in a pdf.js transform matrix. */
const TRANSFORM_Y_INDEX = 5

/**
 * Extracts the text of a PDF in the browser (nothing is uploaded).
 * @param file - PDF picked by the user.
 * @returns Plain text, pages separated by a blank line.
 */
export async function pdfToText(file: File): Promise<string> {
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  const document = await loadingTask.promise
  const pages: string[] = []
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
    const content = await (await document.getPage(pageNumber)).getTextContent()
    let text = ''
    let previousY: number | null = null
    for (const item of content.items) {
      if (!('str' in item)) continue
      const y = item.transform[TRANSFORM_Y_INDEX]
      if (previousY !== null && Math.abs(y - previousY) > LINE_BREAK_THRESHOLD && !text.endsWith('\n')) text += '\n'
      text += item.str
      if (item.hasEOL) text += '\n'
      previousY = y
    }
    pages.push(text)
  }
  await loadingTask.destroy()
  return pages
    .join('\n\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
