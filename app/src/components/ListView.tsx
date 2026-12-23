import { useMemo, useState } from 'react'
import { formatDate } from '../lib/dates'
import { followUpInfo } from '../lib/reminders'
import { STATUSES, statusColorStyle, type Application, type Status } from '../lib/types'

type SortKey = 'company' | 'position' | 'status' | 'appliedAt' | 'updatedAt'
type SortDirection = 1 | -1

interface Props {
  apps: Application[]
  followUpDays: number
  onEdit: (application: Application) => void
  onMove: (id: string, status: Status) => void
}

/**
 * Sortable table of applications, with inline status change.
 * @param props - Applications and actions.
 * @returns The table, or an empty-state message.
 */
export function ListView({ apps, followUpDays, onEdit, onMove }: Props) {
  const [sort, setSort] = useState<{ key: SortKey; direction: SortDirection }>({ key: 'updatedAt', direction: -1 })

  const rows = useMemo(() => {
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
  }, [apps, sort])

  /**
   * Renders a clickable column header.
   * @param key - Field sorted by this column.
   * @param label - Header text.
   * @returns The header cell.
   */
  const sortableHeader = (key: SortKey, label: string) => (
    <th>
      <button
        className="sort"
        onClick={() =>
          setSort((current) => ({ key, direction: current.key === key ? (-current.direction as SortDirection) : 1 }))
        }
      >
        {label} {sort.key === key ? (sort.direction === 1 ? '▲' : '▼') : ''}
      </button>
    </th>
  )

  if (!apps.length) return <p className="empty big">Aucune candidature ne correspond.</p>

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {sortableHeader('company', 'Entreprise')}
            {sortableHeader('position', 'Poste')}
            <th>Contrat</th>
            <th>Source</th>
            {sortableHeader('status', 'Statut')}
            {sortableHeader('appliedAt', 'Envoyée le')}
            <th>Relance</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((application) => {
            const followUp = followUpInfo(application, followUpDays)
            return (
              <tr key={application.id}>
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
                </td>
                <td>{formatDate(application.appliedAt)}</td>
                <td>
                  {followUp ? <span className={followUp.due ? 'badge warn' : 'badge'}>{followUp.days} j</span> : '—'}
                </td>
                <td>
                  <button
                    className="icon-btn"
                    onClick={() => onEdit(application)}
                    aria-label={`Modifier ${application.company}`}
                  >
                    ✎
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
