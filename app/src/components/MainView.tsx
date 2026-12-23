import { lazy, Suspense } from 'react'
import { demoApplications } from '../lib/demo'
import type { Application, ApplicationDraft, Status } from '../lib/types'
import type { useApplications } from '../lib/useApplications'
import type { View } from '../lib/views'
import { AiAssistant } from './AiAssistant'
import { CompareView } from './CompareView'
import { KanbanBoard } from './KanbanBoard'
import { ListView } from './ListView'
import { StatsView } from './StatsView'

/** Loaded on demand: Leaflet is only needed on the map page. */
const MapView = lazy(() => import('./MapView'))

interface Props {
  view: View
  store: ReturnType<typeof useApplications>
  /** Applications left by the filters (Kanban and list). */
  visible: Application[]
  columns: readonly Status[]
  followUpDays: number
  letterAppId: string | null
  onSelectLetter: (id: string | null) => void
  onEdit: (application: Application) => void
  onNew: (draft?: Partial<ApplicationDraft>) => void
  onLetter: (application: Application) => void
}

/**
 * First screen, when the tracker is empty.
 * @param props - Actions.
 * @param props.onNew - Opens an empty form.
 * @param props.onDemo - Loads sample applications.
 * @returns The welcome block.
 */
function Welcome({ onNew, onDemo }: { onNew: () => void; onDemo: () => void }) {
  return (
    <div className="welcome">
      <h2>Bienvenue 👋</h2>
      <p>Suivez vos candidatures en Kanban, recevez des rappels de relance et mesurez ce qui fonctionne.</p>
      <div className="welcome-actions">
        <button className="btn primary" onClick={onNew}>
          Ajouter ma première candidature
        </button>
        <button className="btn" onClick={onDemo}>
          Charger des exemples
        </button>
      </div>
    </div>
  )
}

/**
 * Pages that need at least one application.
 * @param props - Current view, applications and actions.
 * @returns The page.
 */
function DataView({ view, store, visible, columns, followUpDays, onEdit, onNew, onLetter }: Props) {
  switch (view) {
    case 'kanban': {
      const board = { onMove: store.move, onFollowUp: store.followUp, onEdit, onLetter }
      return (
        <KanbanBoard
          apps={visible}
          columns={columns}
          followUpDays={followUpDays}
          onAdd={(status) => onNew({ status })}
          {...board}
        />
      )
    }
    case 'list':
      return <ListView apps={visible} followUpDays={followUpDays} onEdit={onEdit} onMove={store.move} />
    case 'map':
      return (
        <Suspense fallback={<p className="hint">Chargement de la carte…</p>}>
          <MapView apps={store.apps} onGeo={store.saveGeo} onEdit={onEdit} />
        </Suspense>
      )
    case 'compare':
      return <CompareView apps={store.apps} onGeo={store.saveGeo} onEdit={onEdit} />
    default:
      return <StatsView apps={store.apps} />
  }
}

/**
 * The current page: assistant, welcome screen, or one of the data views.
 * @param props - Current view, applications and actions.
 * @returns The main area.
 */
export function MainView(props: Props) {
  const { view, store } = props
  if (view === 'letter') {
    return (
      <AiAssistant
        apps={store.apps}
        selectedId={props.letterAppId}
        onSelect={props.onSelectLetter}
        onSave={store.saveDocument}
        onDescription={store.saveDescription}
      />
    )
  }
  if (!store.loaded) return null
  if (store.apps.length === 0) {
    return <Welcome onNew={() => props.onNew()} onDemo={() => store.importMany(demoApplications())} />
  }
  return <DataView {...props} />
}
