import type { Settings } from '../lib/storage'
import { CONTRACTS, STATUSES, statusLabel } from '../lib/types'
import type { Filter, Filters } from '../lib/useFilters'

const MIN_FOLLOW_UP_DAYS = 1
const MAX_FOLLOW_UP_DAYS = 90
const FILTER_CHIPS: Filter[] = ['all', ...STATUSES.map((status) => status.id), 'due']

/**
 * One button per status, plus "all" and "to follow up", with their counts.
 * @param props - The filters.
 * @param props.filters - Filter values and counts.
 * @returns The chips.
 */
function FilterChips({ filters }: { filters: Filters }) {
  return (
    <div className="chips" role="group" aria-label="Filtrer par statut">
      {FILTER_CHIPS.map((chip) => (
        <button
          key={chip}
          className={`chip ${filters.filter === chip ? 'active' : ''} ${chip === 'due' ? 'warn' : ''}`}
          onClick={() => filters.setFilter(chip)}
        >
          {chip === 'all' ? 'Toutes' : chip === 'due' ? '⏰ À relancer' : statusLabel(chip)}
          <span className="chip-count">{filters.countFor(chip)}</span>
        </button>
      ))}
    </div>
  )
}

/**
 * Number of days without an answer before a follow-up is suggested.
 * @param props - Settings and setter.
 * @param props.settings - Current settings.
 * @param props.onSettings - Saves new settings.
 * @returns The labelled input.
 */
function FollowUpThreshold({ settings, onSettings }: { settings: Settings; onSettings: (settings: Settings) => void }) {
  return (
    <label className="threshold" title="Nombre de jours sans réponse avant de proposer une relance">
      Relance après
      <input
        type="number"
        min={MIN_FOLLOW_UP_DAYS}
        max={MAX_FOLLOW_UP_DAYS}
        value={settings.followUpDays}
        onChange={(event) =>
          onSettings({
            ...settings,
            followUpDays: Math.max(MIN_FOLLOW_UP_DAYS, Number(event.target.value) || MIN_FOLLOW_UP_DAYS),
          })
        }
      />
      j
    </label>
  )
}

/**
 * Search, contract, follow-up delay and status filters.
 * @param props - Filters and settings.
 * @param props.filters - Filter values and setters.
 * @param props.settings - Current settings.
 * @param props.onSettings - Saves new settings.
 * @returns The toolbar.
 */
export function Toolbar({
  filters,
  settings,
  onSettings,
}: {
  filters: Filters
  settings: Settings
  onSettings: (settings: Settings) => void
}) {
  return (
    <div className="toolbar">
      <input
        id="search"
        className="search"
        type="search"
        placeholder="Rechercher une entreprise, un poste, une note…  ( / )"
        value={filters.query}
        onChange={(event) => filters.setQuery(event.target.value)}
      />
      <select
        value={filters.contract}
        onChange={(event) => filters.setContract(event.target.value)}
        aria-label="Type de contrat"
      >
        <option value="all">Tous contrats</option>
        {CONTRACTS.map((contractType) => (
          <option key={contractType}>{contractType}</option>
        ))}
      </select>
      <FollowUpThreshold settings={settings} onSettings={onSettings} />
      <FilterChips filters={filters} />
    </div>
  )
}
