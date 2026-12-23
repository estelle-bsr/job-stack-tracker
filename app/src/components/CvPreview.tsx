import type { ReactNode } from 'react'

const BOLD_SEGMENT = /(\*\*[^*]+\*\*)/g
const BOLD_MARKER = '**'
const LIST_ITEM = /^[-*•]\s+/
const HEADING_PREFIXES = [
  ['### ', 'h3'],
  ['## ', 'h2'],
  ['# ', 'h1'],
] as const

/**
 * Renders **bold** inside a line (the only inline formatting allowed).
 * @param text - One line of Markdown.
 * @returns Text and <strong> elements.
 */
function renderInline(text: string): ReactNode[] {
  return text
    .split(BOLD_SEGMENT)
    .map((segment, index) =>
      segment.startsWith(BOLD_MARKER) && segment.endsWith(BOLD_MARKER) ? (
        <strong key={index}>{segment.slice(BOLD_MARKER.length, -BOLD_MARKER.length)}</strong>
      ) : (
        segment
      ),
    )
}

/**
 * Renders the CV written by the AI from simple Markdown (#, ##, ###, "-" lists, **bold**).
 * React elements are built directly (no injected HTML), so the model's text cannot run code.
 * @param props - CV in Markdown.
 * @returns The CV sheet.
 */
export function CvPreview({ markdown }: { markdown: string }) {
  const blocks: ReactNode[] = []
  let listItems: string[] = []

  /** Ends the bullet list being built, if any, and adds it to the blocks. */
  const closeList = () => {
    if (listItems.length) {
      blocks.push(
        <ul key={blocks.length}>
          {listItems.map((item, index) => (
            <li key={index}>{renderInline(item)}</li>
          ))}
        </ul>,
      )
    }
    listItems = []
  }

  for (const rawLine of markdown.split('\n')) {
    const line = rawLine.trim()
    if (LIST_ITEM.test(line)) {
      listItems.push(line.replace(LIST_ITEM, ''))
      continue
    }
    closeList()
    if (!line) continue
    const key = blocks.length
    const heading = HEADING_PREFIXES.find(([prefix]) => line.startsWith(prefix))
    if (heading) {
      const [prefix, Tag] = heading
      blocks.push(<Tag key={key}>{renderInline(line.slice(prefix.length))}</Tag>)
    } else {
      blocks.push(<p key={key}>{renderInline(line)}</p>)
    }
  }
  closeList()
  return <article className="cv-sheet">{blocks}</article>
}
