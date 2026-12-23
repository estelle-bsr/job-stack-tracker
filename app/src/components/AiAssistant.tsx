import type { DocKind } from '../lib/assistant'
import type { Application } from '../lib/types'
import { displayedDocument, useAssistant, type Assistant } from '../lib/useAssistant'
import { OfferPanel, ProfilePanel } from './AssistantInputs'
import { DocumentArea, GenerationControls, OutputHeader, ViewTabs } from './AssistantOutput'
import { EnginePicker } from './EnginePicker'

interface Props {
  apps: Application[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onSave: (id: string, kind: DocKind, text: string) => void
  /** Saves the job ad text in the application. */
  onDescription: (id: string, text: string) => void
}

/**
 * Points of the answer the user should check.
 * @param props - The notes.
 * @param props.notes - Points to check.
 * @returns The list, or nothing.
 */
function NotesToCheck({ notes }: { notes: string[] }) {
  if (!notes.length) return null
  return (
    <div className="notes">
      <h4>À vérifier</h4>
      <ul>
        {notes.map((note, index) => (
          <li key={index}>{note}</li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Right side of the page: what to generate, how, and the result.
 * @param props - Assistant state and save action.
 * @param props.assistant - Assistant state.
 * @param props.onSave - Saves a document in the application.
 * @returns The output panel.
 */
function OutputPanel({ assistant, onSave }: { assistant: Assistant; onSave: Props['onSave'] }) {
  const display = displayedDocument(assistant)
  const { notice } = assistant
  return (
    <section className="panel letter-output">
      <OutputHeader assistant={assistant} display={display} onSave={onSave} />
      <GenerationControls assistant={assistant} display={display} />
      <ViewTabs assistant={assistant} />
      {notice && <p className={notice.kind === 'error' ? 'alert' : 'info'}>{notice.text}</p>}
      <DocumentArea assistant={assistant} display={display} />
      <NotesToCheck notes={display.notes} />
    </section>
  )
}

/**
 * AI assistant page: profile, offer and engine on the left; generated letter or CV on the right.
 * @param props - Applications, selected application and save handlers.
 * @returns The page.
 */
export function AiAssistant({ apps, selectedId, onSelect, onSave, onDescription }: Props) {
  const assistant = useAssistant(apps, selectedId)
  return (
    <div className="letter-layout">
      <div className="letter-inputs">
        <ProfilePanel assistant={assistant} />
        <OfferPanel
          assistant={assistant}
          apps={apps}
          selectedId={selectedId}
          onSelect={onSelect}
          onDescription={onDescription}
        />
        <EnginePicker
          value={assistant.engine}
          onChange={assistant.setEngine}
          disabled={assistant.busy}
          onKeyChange={assistant.refreshKey}
        />
      </div>
      <OutputPanel assistant={assistant} onSave={onSave} />
    </div>
  )
}
