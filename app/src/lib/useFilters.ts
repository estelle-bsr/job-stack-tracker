import { useMemo, useState } from 'react'
import { isDue } from './reminders'
import { STATUSES, type Application, type Status } from './types'

/** "all", applications to follow up, or one status. */
export type Filter = 'all' | 'due' | Status

/** Kanban columns shown for the "to follow up" filter. */
const FOLLOW_UP_COLUMNS: readonly Status[] = ['sent', 'follow_up']

/**
 * Keeps the applications matching a search text and a contract type.
 * @param apps - All applications.
 * @param query - Text searched in company, position, notes, place and source.
 * @param contract - Contract type, or "all".
 * @returns The matching applications.
 */
function search(apps: Application[], query: string, contract: string): Application[] {
  const normalizedQuery = query.trim().toLowerCase()
  return apps.filter(
    (application) =>
      (contract === 'all' || application.contract === contract) &&
      (!normalizedQuery ||
        [application.company, application.position, application.notes, application.location, application.source].some(
          (text) => text.toLowerCase().includes(normalizedQuery),
        )),
  )
}

/**
 * @param application - An application.
 * @param filter - Chosen filter.
 * @param followUpDays - Days without an answer before a follow-up.
 * @returns True if the application matches the filter.
 */
function matches(application: Application, filter: Filter, followUpDays: number): boolean {
  if (filter === 'all') return true
  if (filter === 'due') return isDue(application, followUpDays)
  return application.status === filter
}

/**
 * Search, contract and status filters of the Kanban board and the list.
 * @param apps - All applications.
 * @param followUpDays - Days without an answer before a follow-up.
 * @returns The filter values and setters, the visible applications, the counts and the Kanban columns.
 */
export function useFilters(apps: Application[], followUpDays: number) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [contract, setContract] = useState('all')

  // The status counters only apply the search and contract filters.
  const searched = useMemo(() => search(apps, query, contract), [apps, query, contract])
  const visible = useMemo(
    () => searched.filter((application) => matches(application, filter, followUpDays)),
    [searched, filter, followUpDays],
  )
  const dueCount = useMemo(
    () => apps.filter((application) => isDue(application, followUpDays)).length,
    [apps, followUpDays],
  )
  /**
   * @param chip - Filter chip.
   * @returns Number of searched applications matching it.
   */
  const countFor = (chip: Filter) => searched.filter((application) => matches(application, chip, followUpDays)).length
  const columns: readonly Status[] =
    filter === 'all' ? STATUSES.map((status) => status.id) : filter === 'due' ? FOLLOW_UP_COLUMNS : [filter]

  return { query, setQuery, filter, setFilter, contract, setContract, visible, dueCount, countFor, columns }
}

export type Filters = ReturnType<typeof useFilters>
