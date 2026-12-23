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

type CardActions = Pick<Props, 'followUpDays' | 'onEdit' | 'onFollowUp' | 'onLetter'>

interface ColumnProps extends CardActions {
  column: (typeof STATUSES)[number]
  cards: Application[]
  hovered: boolean
  onHover: (status: Status | null) => void
  onMove: (id: string, status: Status) => void
  onAdd: (status: Status) => void
}

/**
 * Drag-and-drop handlers that make a column accept cards.
 * @param status - Status of the column.
 * @param onHover - Highlights the column under the pointer (null: none).
 * @param onMove - Moves the dropped card.
 * @returns Props to spread on the column element.
 */
function dropTarget(
  status: Status,
  onHover: (status: Status | null) => void,
  onMove: (id: string, status: Status) => void,
) {
  return {
    onDragOver: (event: DragEvent) => {
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'
      onHover(status)
    },
    onDragLeave: (event: DragEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node)) onHover(null)
    },
    onDrop: (event: DragEvent) => {
      event.preventDefault()
      onHover(null)
      const id = event.dataTransfer.getData(DRAG_DATA_TYPE)
      if (id) onMove(id, status)
    },
  }
}

/**
 * One Kanban column: header with its count, then its cards; accepts dropped cards.
 * @param props - The column, its cards and the actions.
 * @returns The column.
 */
function KanbanColumn({ column, cards, hovered, onHover, onMove, onAdd, ...cardActions }: ColumnProps) {
  return (
    <section
      className={`column ${hovered ? 'over' : ''}`}
      style={statusColorStyle(column.id)}
      {...dropTarget(column.id, onHover, onMove)}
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
            followUpDays={cardActions.followUpDays}
            onEdit={() => cardActions.onEdit(application)}
            onFollowUp={() => cardActions.onFollowUp(application.id)}
            onLetter={() => cardActions.onLetter(application)}
          />
        ))}
        {cards.length === 0 && <p className="empty">Glissez une carte ici</p>}
      </div>
    </section>
  )
}

/**
 * Kanban board: one column per status, cards moved by drag and drop.
 * @param props - Applications, visible columns and actions.
 * @returns The board.
 */
export function KanbanBoard({ apps, columns, ...actions }: Props) {
  const [hoveredColumn, setHoveredColumn] = useState<Status | null>(null)
  return (
    <div className="board">
      {STATUSES.filter((status) => columns.includes(status.id)).map((column) => (
        <KanbanColumn
          key={column.id}
          column={column}
          cards={apps.filter((application) => application.status === column.id)}
          hovered={hoveredColumn === column.id}
          onHover={setHoveredColumn}
          {...actions}
        />
      ))}
    </div>
  )
}
