import { formatDate } from '../lib/dates'
import { followUpInfo } from '../lib/reminders'
import type { Application } from '../lib/types'

/** Must match KanbanBoard's DRAG_DATA_TYPE (not imported to avoid a circular import). */
const DRAG_DATA_TYPE = 'text/plain'

interface Props {
  app: Application
  followUpDays: number
  onEdit: () => void
  onFollowUp: () => void
  onLetter: () => void
}

/**
 * Bottom of a card: date sent, assistant button and link to the offer.
 * @param props - The application and the assistant action.
 * @param props.app - The application.
 * @param props.onLetter - Opens the AI assistant.
 * @returns The card footer.
 */
function CardFoot({ app, onLetter }: Pick<Props, 'app' | 'onLetter'>) {
  const hasDocuments = !!(app.coverLetter || app.tailoredCv)
  return (
    <div className="card-foot">
      <span className="date" title="Date d'envoi">
        {app.appliedAt ? `Envoyée le ${formatDate(app.appliedAt)}` : 'Pas encore envoyée'}
      </span>
      <span className="card-actions">
        <button
          className={`icon-btn ${hasDocuments ? 'has-letter' : ''}`}
          onClick={onLetter}
          title={
            hasDocuments
              ? 'Lettre / CV enregistrés — ouvrir l’assistant IA'
              : 'Générer lettre et CV adaptés (assistant IA)'
          }
          aria-label={`Assistant IA pour ${app.company}`}
        >
          ✨
        </button>
        {app.url && (
          <a href={app.url} target="_blank" rel="noreferrer" className="link" aria-label="Voir l'offre">
            ↗
          </a>
        )}
      </span>
    </div>
  )
}

/**
 * Kanban card of one application, draggable, with a follow-up banner when an answer is overdue.
 * @param props - The application and its actions.
 * @returns The card.
 */
export function ApplicationCard({ app, followUpDays, onEdit, onFollowUp, onLetter }: Props) {
  const followUp = followUpInfo(app, followUpDays)

  return (
    <article
      className={`card ${followUp?.due ? 'due' : ''}`}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData(DRAG_DATA_TYPE, app.id)
        event.dataTransfer.effectAllowed = 'move'
        event.currentTarget.classList.add('dragging')
      }}
      onDragEnd={(event) => event.currentTarget.classList.remove('dragging')}
      onDoubleClick={onEdit}
    >
      <div className="card-top">
        <strong className="company">{app.company}</strong>
        <button className="icon-btn" onClick={onEdit} aria-label={`Modifier ${app.company}`}>
          ✎
        </button>
      </div>
      <div className="position">{app.position}</div>
      <div className="tags">
        <span className="tag">{app.contract}</span>
        {app.source && <span className="tag muted">{app.source}</span>}
        {app.location && <span className="tag muted">{app.location}</span>}
      </div>
      <CardFoot app={app} onLetter={onLetter} />
      {followUp?.due && (
        <div className="followup">
          <span>⏰ Pas de réponse depuis {followUp.days} j</span>
          <button className="btn tiny" onClick={onFollowUp}>
            J'ai relancé
          </button>
        </div>
      )}
    </article>
  )
}
