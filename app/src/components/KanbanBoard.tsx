import { useState, type DragEvent } from 'react'
import { STATUSES, statusColorStyle, type Application, type Status } from '../lib/types'
import { ApplicationCard } from './ApplicationCard'

/** Must match ApplicationCard's DRAG_DATA_TYPE. */
const DRAG_DATA_TYPE = 'text/plain'

interface Props {
  apps: Application[]
  columns: readonly Status[]
  followUpDays: number
  onMove: (id: string, status: Status) => void
  onEdit: (application: Application) => void
  onFollowUp: (id: string) => void
  onAdd: (status: Status) => void
  onLetter: (application: Application) => void
}

/**
 * Kanban board: one column per status, cards moved by drag and drop.
 * @param props - Applications, visible columns and actions.
 * @returns The board.
 */
export function KanbanBoard({ apps, columns, followUpDays, onMove, onEdit, onFollowUp, onAdd, onLetter }: Props) {
  const [hoveredColumn, setHoveredColumn] = useState<Status | null>(null)

  /**
   * Accepts a dragged card over a column.
   * @param event - Drag event.
   * @param status - Column under the pointer.
   */
  const handleDragOver = (event: DragEvent, status: Status) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    setHoveredColumn(status)
  }

  /**
   * Moves the dropped card to the column.
   * @param event - Drop event.
   * @param status - Target column.
   */
  const handleDrop = (event: DragEvent, status: Status) => {
    event.preventDefault()
    setHoveredColumn(null)
    const id = event.dataTransfer.getData(DRAG_DATA_TYPE)
    if (id) onMove(id, status)
  }

  return (
    <div className="board">
      {STATUSES.filter((status) => columns.includes(status.id)).map((column) => {
        const cards = apps.filter((application) => application.status === column.id)
        return (
          <section
            key={column.id}
            className={`column ${hoveredColumn === column.id ? 'over' : ''}`}
            style={statusColorStyle(column.id)}
            onDragOver={(event) => handleDragOver(event, column.id)}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node)) setHoveredColumn(null)
            }}
            onDrop={(event) => handleDrop(event, column.id)}
          >
            <header className="column-head">
              <span className="dot" />
              <h3>{column.label}</h3>
              <span className="count">{cards.length}</span>
              <button className="icon-btn" onClick={() => onAdd(column.id)} aria-label={`Ajouter dans ${column.label}`}>
                ＋
              </button>
            </header>
            <div className="column-body">
              {cards.map((application) => (
                <ApplicationCard
                  key={application.id}
                  app={application}
                  followUpDays={followUpDays}
                  onEdit={() => onEdit(application)}
                  onFollowUp={() => onFollowUp(application.id)}
                  onLetter={() => onLetter(application)}
                />
              ))}
              {cards.length === 0 && <p className="empty">Glisse une carte ici</p>}
            </div>
          </section>
        )
      })}
    </div>
  )
}

