import type { Backup } from '../lib/useBackup'
import { VIEWS, type View } from '../lib/views'

const VIEW_LABELS: Record<View, string> = {
  kanban: 'Kanban',
  list: 'Liste',
  map: '🗺️ Carte',
  compare: '⚖️ Comparer',
  stats: 'Statistiques',
  letter: '✨ Assistant IA',
}

interface Props {
  count: number
  view: View
  onView: (view: View) => void
  backup: Backup
  onBackup: () => void
  onExport: () => void
  onImport: () => void
  onNew: () => void
}

/**
 * Logo, name and number of applications.
 * @param props - Number of applications.
 * @param props.count - Number of applications.
 * @returns The brand block.
 */
function Brand({ count }: { count: number }) {
  return (
    <div className="brand">
      <img className="logo" src={`${import.meta.env.BASE_URL}logo.svg`} alt="" width="36" height="36" />
      <div>
        <h1>Job &amp; Stack Tracker</h1>
        <p>{count} candidature(s) suivie(s)</p>
      </div>
    </div>
  )
}

/**
 * One tab per view.
 * @param props - Current view and setter.
 * @returns The tabs.
 */
function Tabs({ view, onView }: Pick<Props, 'view' | 'onView'>) {
  return (
    <nav className="tabs" role="tablist">
      {VIEWS.map((tab) => (
        <button
          key={tab}
          role="tab"
          aria-selected={view === tab}
          className={view === tab ? 'active' : ''}
          onClick={() => onView(tab)}
        >
          {VIEW_LABELS[tab]}
        </button>
      ))}
    </nav>
  )
}

/**
 * Backup, export, import and "new application" buttons.
 * @param props - Backup state and actions.
 * @returns The buttons.
 */
function Actions({ backup, onBackup, onExport, onImport, onNew }: Omit<Props, 'count' | 'view' | 'onView'>) {
  const needsAttention = backup.reminder || backup.auto === 'paused'
  return (
    <div className="actions">
      <button
        className={`btn ghost backup-btn ${needsAttention ? 'attention' : ''}`}
        onClick={onBackup}
        title={
          backup.auto === 'active'
            ? `Sauvegarde automatique active (${backup.state.autoFileName})`
            : 'Sauvegarder / restaurer vos données'
        }
      >
        {backup.auto === 'active' ? '✓ Sauvegarde' : '💾 Sauvegarde'}
      </button>
      <button className="btn ghost" onClick={onExport}>
        Export CSV
      </button>
      <button className="btn ghost" onClick={onImport}>
        Importer
      </button>
      <button className="btn primary" onClick={onNew} title="Raccourci : N">
        + Nouvelle
      </button>
    </div>
  )
}

/**
 * Top bar: brand, view tabs and main actions.
 * @param props - Current view, backup state and actions.
 * @returns The header.
 */
export function TopBar({ count, view, onView, ...actions }: Props) {
  return (
    <header className="topbar">
      <Brand count={count} />
      <Tabs view={view} onView={onView} />
      <Actions {...actions} />
    </header>
  )
}
