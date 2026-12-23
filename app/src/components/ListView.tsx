import { useMemo, useState } from 'react'
import { formatDate } from '../lib/dates'
import { followUpInfo } from '../lib/reminders'
import { STATUSES, statusColorStyle, type Application, type Status } from '../lib/types'

type SortKey = 'company' | 'position' | 'status' | 'appliedAt' | 'updatedAt'
type SortDirection = 1 | -1
interface Sort {
  key: SortKey
  direction: SortDirection
}

interface Props {
  apps: Application[]
  followUpDays: number
  onEdit: (application: Application) => void
  onMove: (id: string, status: Status) => void
}

/**
 * Sorts applications by one column.
 * @param apps - Applications.
 * @param sort - Column and direction.
 * @returns A sorted copy.
 */
function sortApplications(apps: Application[], sort: Sort): Application[] {
  /**
   * @param application - Row to sort.
   * @returns The value compared for the chosen column.
   */
  const sortValue = (application: Application) =>
    sort.key === 'status'
      ? STATUSES.findIndex((status) => status.id === application.status)
      : (application[sort.key] ?? '')
  return [...apps].sort((first, second) => {
    const firstValue = sortValue(first)
    const secondValue = sortValue(second)
    const comparison = firstValue > secondValue ? 1 : firstValue < secondValue ? -1 : 0
    return comparison * sort.direction
  })
}

/**
 * Clickable column header; a second click reverses the order.
 * @param props - Column, label and current sort.
 * @param props.column - Field sorted by this column.
 * @param props.label - Header text.
 * @param props.sort - Current sort.
 * @param props.onSort - Changes the sort.
 * @returns The header cell.
 */
function SortableHeader({
  column,
  label,
  sort,
  onSort,
}: {
  column: SortKey
  label: string
  sort: Sort
  onSort: (sort: Sort) => void
}) {
  return (
    <th>
      <button
        className="sort"
        onClick={() => onSort({ key: column, direction: sort.key === column ? (-sort.direction as SortDirection) : 1 })}
      >
        {label} {sort.key === column ? (sort.direction === 1 ? '▲' : '▼') : ''}
      </button>
    </th>
  )
}

/**
 * Status menu of a row: changing it moves the application.
 * @param props - The application and the move action.
 * @param props.application - The application.
 * @param props.onMove - Changes its status.
 * @returns The menu.
 */
function StatusSelect({ application, onMove }: { application: Application; onMove: Props['onMove'] }) {
  return (
    <select
      className="status-select"
      style={statusColorStyle(application.status)}
      value={application.status}
      onChange={(event) => onMove(application.id, event.target.value as Status)}
      aria-label={`Statut de ${application.company}`}
    >
      {STATUSES.map((status) => (
        <option key={status.id} value={status.id}>
          {status.label}
        </option>
      ))}
    </select>
  )
}

/**
 * One table row.
 * @param props - The application, follow-up delay and actions.
 * @param props.application - The application.
 * @returns The row.
 */
function ApplicationRow({
  application,
  followUpDays,
  onEdit,
  onMove,
}: Omit<Props, 'apps'> & { application: Application }) {
  const followUp = followUpInfo(application, followUpDays)
  return (
    <tr>
      <td>
        <strong>{application.company}</strong>
      </td>
      <td>
        {application.url ? (
          <a href={application.url} target="_blank" rel="noreferrer">
            {application.position}
          </a>
        ) : (
          application.position
        )}
      </td>
      <td>{application.contract}</td>
      <td>{application.source}</td>
      <td>
        <StatusSelect application={application} onMove={onMove} />
      </td>
      <td>{formatDate(application.appliedAt)}</td>
      <td>{followUp ? <span className={followUp.due ? 'badge warn' : 'badge'}>{followUp.days} j</span> : '—'}</td>
      <td>
        <button className="icon-btn" onClick={() => onEdit(application)} aria-label={`Modifier ${application.company}`}>
          ✎
        </button>
      </td>
    </tr>
  )
}

/**
 * Sortable table of applications, with inline status change.
 * @param props - Applications and actions.
 * @returns The table, or an empty-state message.
 */
export function ListView({ apps, ...rowProps }: Props) {
  const [sort, setSort] = useState<Sort>({ key: 'updatedAt', direction: -1 })
  const rows = useMemo(() => sortApplications(apps, sort), [apps, sort])
  if (!apps.length) return <p className="empty big">Aucune candidature ne correspond.</p>

  const header = { sort, onSort: setSort }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <SortableHeader column="company" label="Entreprise" {...header} />
            <SortableHeader column="position" label="Poste" {...header} />
            <th>Contrat</th>
            <th>Source</th>
            <SortableHeader column="status" label="Statut" {...header} />
            <SortableHeader column="appliedAt" label="Envoyée le" {...header} />
            <th>Relance</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((application) => (
            <ApplicationRow key={application.id} application={application} {...rowProps} />
          ))}
        </tbody>
      </table>
    </div>
  )
}
