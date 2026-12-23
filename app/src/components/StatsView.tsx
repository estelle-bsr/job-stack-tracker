import { useMemo, type CSSProperties } from 'react'
import { formatDate } from '../lib/dates'
import { computeStats } from '../lib/stats'
import { STATUSES, type Application } from '../lib/types'

const PERCENT = 100
/** "DD/MM" part of a DD/MM/YYYY date. */
const DAY_MONTH_LENGTH = 5

/**
 * @param ratio - Value between 0 and 1.
 * @returns A French percentage, e.g. "42 %".
 */
const formatPercent = (ratio: number): string => `${Math.round(ratio * PERCENT)} %`

/**
 * Passes a bar length to CSS (the only inline style: the value comes from data).
 * @param ratio - Value between 0 and 1.
 * @param color - Optional bar color.
 * @returns Style setting `--bar-size` (and `--bar-color`).
 */
function barStyle(ratio: number, color?: string): CSSProperties {
  return { '--bar-size': `${ratio * PERCENT}%`, ...(color ? { '--bar-color': color } : {}) } as CSSProperties
}

type Stats = ReturnType<typeof computeStats>

/**
 * The four key figures at the top of the page.
 * @param props - The statistics.
 * @param props.stats - Computed statistics.
 * @returns The row of tiles.
 */
function KeyFigures({ stats }: { stats: Stats }) {
  return (
    <div className="kpis">
      <KeyFigure label="Candidatures envoyées" value={String(stats.sent)} detail={`${stats.total} au total`} />
      <KeyFigure
        label="Taux de réponse"
        value={formatPercent(stats.responseRate)}
        detail={`${stats.responded} réponse(s)`}
      />
      <KeyFigure
        label="Taux d'entretien"
        value={formatPercent(stats.interviewRate)}
        detail={`${stats.interviews} entretien(s), ${stats.offers} offre(s)`}
      />
      <KeyFigure
        label="Délai moyen de réponse"
        value={stats.averageResponseDays === null ? '—' : `${stats.averageResponseDays.toFixed(1)} j`}
        detail="entre l'envoi et la 1ʳᵉ réponse"
      />
    </div>
  )
}

/**
 * Horizontal bars: number of applications per status.
 * @param props - The statistics.
 * @param props.stats - Computed statistics.
 * @returns The panel.
 */
function StatusPanel({ stats }: { stats: Stats }) {
  const largestStatus = Math.max(1, ...Object.values(stats.byStatus))
  return (
    <section className="panel">
      <h3>Répartition par statut</h3>
      {STATUSES.map((status) => (
        <div className="hbar" key={status.id}>
          <span className="hbar-label">{status.label}</span>
          <span className="hbar-track">
            <span
              className="hbar-fill colored"
              style={barStyle(stats.byStatus[status.id] / largestStatus, status.color)}
            />
          </span>
          <span className="hbar-value">{stats.byStatus[status.id]}</span>
        </div>
      ))}
    </section>
  )
}

/**
 * Vertical bars: applications sent each week.
 * @param props - The statistics.
 * @param props.stats - Computed statistics.
 * @returns The panel.
 */
function WeeklyPanel({ stats }: { stats: Stats }) {
  const busiestWeek = Math.max(1, ...stats.weekly.map((week) => week.count))
  return (
    <section className="panel">
      <h3>Envois par semaine</h3>
      <div className="vbars">
        {stats.weekly.map((week) => (
          <div className="vbar" key={week.week} title={`Semaine du ${formatDate(week.week)} : ${week.count}`}>
            <span className="vbar-value">{week.count || ''}</span>
            <span className="vbar-fill" style={barStyle(week.count / busiestWeek)} />
            <span className="vbar-label">{formatDate(week.week).slice(0, DAY_MONTH_LENGTH)}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

/**
 * One row of the sources table.
 * @param props - The source figures.
 * @param props.source - Figures of one source.
 * @returns The row.
 */
function SourceRow({ source }: { source: Stats['bySource'][number] }) {
  return (
    <tr key={source.source}>
      <td>{source.source}</td>
      <td>{source.sent}</td>
      <td>{source.responded}</td>
      <td>{source.interviews}</td>
      <td>
        <span className="hbar-track inline">
          <span className="hbar-fill" style={barStyle(source.responseRate)} />
        </span>
        {formatPercent(source.responseRate)}
      </td>
    </tr>
  )
}

/**
 * Table of sources, best response rate first.
 * @param props - The statistics.
 * @param props.stats - Computed statistics.
 * @returns The panel.
 */
function SourcesPanel({ stats }: { stats: Stats }) {
  if (stats.bySource.length === 0) {
    return (
      <section className="panel wide">
        <h3>Sources qui marchent le mieux</h3>
        <p className="empty">Aucune candidature envoyée pour l'instant.</p>
      </section>
    )
  }
  return (
    <section className="panel wide">
      <h3>Sources qui marchent le mieux</h3>
      <table>
        <thead>
          <tr>
            <th>Source</th>
            <th>Envoyées</th>
            <th>Réponses</th>
            <th>Entretiens</th>
            <th>Taux de réponse</th>
          </tr>
        </thead>
        <tbody>
          {stats.bySource.map((source) => (
            <SourceRow key={source.source} source={source} />
          ))}
        </tbody>
      </table>
    </section>
  )
}

/**
 * Statistics page: key figures, status breakdown, applications sent per week, best sources.
 * @param props - All applications.
 * @returns The page, or an empty-state message.
 */
export function StatsView({ apps }: { apps: Application[] }) {
  const stats = useMemo(() => computeStats(apps), [apps])
  if (!apps.length) return <p className="empty big">Ajoutez quelques candidatures pour voir vos statistiques.</p>
  return (
    <div className="stats">
      <KeyFigures stats={stats} />
      <div className="panels">
        <StatusPanel stats={stats} />
        <WeeklyPanel stats={stats} />
        <SourcesPanel stats={stats} />
      </div>
    </div>
  )
}

/**
 * One key figure tile.
 * @param props - Label, main value and detail line.
 * @returns The tile.
 */
function KeyFigure({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="kpi">
      <span className="kpi-label">{label}</span>
      <span className="kpi-value">{value}</span>
      <span className="kpi-sub">{detail}</span>
    </div>
  )
}
