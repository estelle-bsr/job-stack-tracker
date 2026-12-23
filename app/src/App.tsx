import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { AiAssistant } from './components/AiAssistant'
import { ApplicationForm } from './components/ApplicationForm'
import { BackupPanel } from './components/BackupPanel'
import { CompareView } from './components/CompareView'
import { KanbanBoard } from './components/KanbanBoard'
import { ListView } from './components/ListView'
import { StatsView } from './components/StatsView'
import { emptyDraft } from './lib/applications'
import { ago } from './lib/backup'
import { today } from './lib/dates'
import { demoApplications } from './lib/demo'
import { findDuplicate, parseIncomingOffer } from './lib/incoming'
import { download, importFile, toCSV } from './lib/io'
import { isDue } from './lib/reminders'
import { loadSettings, saveSettings } from './lib/storage'
import {
  CONTRACTS,
  OFFER_FIELDS,
  STATUSES,
  statusLabel,
  type Application,
  type ApplicationDraft,
  type Status,
} from './lib/types'
import { useApplications } from './lib/useApplications'
import { useBackup } from './lib/useBackup'

/** Loaded on demand: Leaflet is only needed on the map page. */
const MapView = lazy(() => import('./components/MapView'))

type View = (typeof VIEWS)[number]
type Filter = 'all' | 'due' | Status
type FormState = { mode: 'new'; draft: ApplicationDraft } | { mode: 'edit'; app: Application } | null

const INCOMING_OFFER = parseIncomingOffer(window.location.search)
if (INCOMING_OFFER) window.history.replaceState(null, '', window.location.pathname + window.location.hash)
/** Module-level flag: StrictMode runs effects twice in development. */
let incomingOfferHandled = false

const VIEWS = ['kanban', 'list', 'map', 'compare', 'stats', 'letter'] as const
const VIEW_LABELS: Record<View, string> = {
  kanban: 'Kanban',
  list: 'Liste',
  map: '🗺️ Carte',
  compare: '⚖️ Comparer',
  stats: 'Statistiques',
  letter: '✨ Assistant IA',
}
const TOAST_DURATION_MS = 4500
/** Fields of an already tracked offer that the extension may fill in when they are empty. */
const COMPLETABLE_FIELDS = ['description', ...OFFER_FIELDS.map(([field]) => field)] as const
const MIN_FOLLOW_UP_DAYS = 1

/**
 * @returns The view named in the URL hash, or the Kanban board.
 */
function initialView(): View {
  const hash = window.location.hash.slice(1)
  return VIEWS.find((view) => view === hash) ?? 'kanban'
}

/**
 * Root component: top bar, filters, current view, dialogs.
 * @returns The whole application.
 */
export default function App() {
  const store = useApplications()
  const backup = useBackup(store.apps, store.loaded)
  const [showBackup, setShowBackup] = useState(false)
  const [view, setViewState] = useState<View>(initialView)

  /**
   * Switches view and keeps it in the URL hash (so a reload stays on the same page).
   * @param nextView - View to show.
   */
  const setView = (nextView: View) => {
    setViewState(nextView)
    window.history.replaceState(null, '', nextView === 'kanban' ? window.location.pathname : `#${nextView}`)
  }
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [contract, setContract] = useState<string>('all')
  const [settings, setSettings] = useState(loadSettings)
  const [form, setForm] = useState<FormState>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [letterAppId, setLetterAppId] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => saveSettings(settings), [settings])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), TOAST_DURATION_MS)
    return () => clearTimeout(timer)
  }, [toast])

  // Offer sent by the extension: saved directly (unless already tracked) or prefilled form.
  // Runs once, when the asynchronous data load is done.
  /* oxlint-disable react/set-state-in-effect */
  useEffect(() => {
    if (!store.loaded || !INCOMING_OFFER || incomingOfferHandled) return
    incomingOfferHandled = true
    const { draft, save } = INCOMING_OFFER
    const duplicate = findDuplicate(store.apps, draft)
    if (duplicate) {
      // Fills what the existing application lacks (job ad, address, salary…) with what the extension sent.
      const missingFields = COMPLETABLE_FIELDS.filter((field) => !duplicate[field].trim() && draft[field].trim())
      const completed = missingFields.length
        ? { ...duplicate, ...Object.fromEntries(missingFields.map((field) => [field, draft[field]])) }
        : duplicate
      if (completed !== duplicate) store.update(duplicate.id, completed)
      setToast(`Cette offre est déjà dans ton tracker (${duplicate.company} — ${duplicate.position}).`)
      setForm({ mode: 'edit', app: completed })
    } else if (save) {
      store.add(draft)
      setToast(`✓ Ajoutée : ${draft.company} — ${draft.position}`)
    } else {
      setForm({ mode: 'new', draft })
    }
  }, [store])
  /* oxlint-enable react/set-state-in-effect */

  // /?demo loads sample applications when the tracker is empty (demo link).
  const { loaded, apps, importMany } = store
  useEffect(() => {
    if (loaded && new URLSearchParams(window.location.search).has('demo')) {
      window.history.replaceState(null, '', window.location.pathname)
      if (apps.length === 0) importMany(demoApplications())
    }
  }, [loaded, apps.length, importMany])

  // Shortcuts: "n" new application, "/" search.
  useEffect(() => {
    /**
     * Handles the keyboard shortcuts, except while typing in a field.
     * @param event - Key pressed.
     */
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest('input, textarea, select, dialog')) return
      if (event.key === 'n') {
        event.preventDefault()
        setForm({ mode: 'new', draft: emptyDraft() })
      }
      if (event.key === '/') {
        event.preventDefault()
        document.getElementById('search')?.focus()
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  // Search and contract filters (also used by the status filter counters).
  const searched = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return store.apps.filter(
      (application) =>
        (contract === 'all' || application.contract === contract) &&
        (!normalizedQuery ||
          [application.company, application.position, application.notes, application.location, application.source].some(
            (text) => text.toLowerCase().includes(normalizedQuery),
          )),
    )
  }, [store.apps, query, contract])

  const visible = useMemo(
    () =>
      searched.filter((application) =>
        filter === 'all'
          ? true
          : filter === 'due'
            ? isDue(application, settings.followUpDays)
            : application.status === filter,
      ),
    [searched, filter, settings.followUpDays],
  )

  const dueCount = useMemo(
    () => store.apps.filter((application) => isDue(application, settings.followUpDays)).length,
    [store.apps, settings.followUpDays],
  )

  /**
   * @param chip - Filter chip.
   * @returns Number of searched applications matching it.
   */
  const countFor = (chip: Filter): number => {
    if (chip === 'all') return searched.length
    if (chip === 'due') return searched.filter((application) => isDue(application, settings.followUpDays)).length
    return searched.filter((application) => application.status === chip).length
  }

  const columns: readonly Status[] =
    filter === 'all' ? STATUSES.map((status) => status.id) : filter === 'due' ? ['sent', 'follow_up'] : [filter]

  /**
   * Imports a JSON or CSV file after confirmation.
   * @param file - File picked by the user.
   */
  const importApplications = async (file: File) => {
    try {
      const list = await importFile(file)
      if (!list.length) {
        alert('Aucune candidature trouvée dans ce fichier.')
        return
      }
      if (confirm(`Importer ${list.length} candidature(s) ? Les fiches ayant le même identifiant seront remplacées.`)) {
        store.importMany(list)
      }
    } catch (importError) {
      alert(`Import impossible : ${(importError as Error).message}`)
    }
  }

  /**
   * Saves the form: creates or updates the application.
   * @param draft - Form value.
   */
  const submitForm = (draft: ApplicationDraft) => {
    if (form?.mode === 'edit') store.update(form.app.id, draft)
    else store.add(draft)
    setForm(null)
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img className="logo" src={`${import.meta.env.BASE_URL}logo.svg`} alt="" width="36" height="36" />
          <div>
            <h1>Job &amp; Stack Tracker</h1>
            <p>{store.apps.length} candidature(s) suivie(s)</p>
          </div>
        </div>
        <nav className="tabs" role="tablist">
          {VIEWS.map((tab) => (
            <button
              key={tab}
              role="tab"
              aria-selected={view === tab}
              className={view === tab ? 'active' : ''}
              onClick={() => setView(tab)}
            >
              {VIEW_LABELS[tab]}
            </button>
          ))}
        </nav>
        <div className="actions">
          <button
            className={`btn ghost backup-btn ${backup.reminder || backup.auto === 'paused' ? 'attention' : ''}`}
            onClick={() => setShowBackup(true)}
            title={
              backup.auto === 'active'
                ? `Sauvegarde automatique active (${backup.state.autoFileName})`
                : 'Sauvegarder / restaurer tes données'
            }
          >
            {backup.auto === 'active' ? '✓ Sauvegarde' : '💾 Sauvegarde'}
          </button>
          <button
            className="btn ghost"
            onClick={() => download(`candidatures-${today()}.csv`, toCSV(store.apps), 'text/csv;charset=utf-8')}
          >
            Export CSV
          </button>
          <button className="btn ghost" onClick={() => fileInput.current?.click()}>
            Importer
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,.csv"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void importApplications(file)
              event.target.value = ''
            }}
          />
          <button
            className="btn primary"
            onClick={() => setForm({ mode: 'new', draft: emptyDraft() })}
            title="Raccourci : N"
          >
            + Nouvelle
          </button>
        </div>
      </header>

      {backup.auto === 'paused' ? (
        <div className="banner backup-banner" role="status">
          <span>
            💾 La sauvegarde automatique dans <strong>{backup.state.autoFileName ?? 'ton fichier'}</strong> est en pause
            : le navigateur redemande l'autorisation.
          </span>
          <span className="banner-actions">
            <button className="btn tiny primary" onClick={() => void backup.resumeAuto()}>
              Reprendre
            </button>
          </span>
        </div>
      ) : (
        backup.reminder && (
          <div className="banner backup-banner" role="status">
            <span>
              💾{' '}
              {backup.state.lastBackupAt
                ? `Dernière sauvegarde ${ago(backup.state.lastBackupAt)}, et tu as fait des modifications depuis.`
                : `Tes ${store.apps.length} candidatures ne sont enregistrées que dans ce navigateur.`}{' '}
              Une sauvegarde évite de tout perdre si les données du navigateur sont effacées.
            </span>
            <span className="banner-actions">
              <button className="btn tiny primary" onClick={backup.downloadBackup}>
                Sauvegarder maintenant
              </button>
              {backup.autoSupported && (
                <button className="btn tiny" onClick={() => setShowBackup(true)}>
                  Sauvegarde auto…
                </button>
              )}
              <button className="btn tiny ghost" onClick={backup.snooze}>
                Plus tard
              </button>
            </span>
          </div>
        )
      )}

      {dueCount > 0 && filter !== 'due' && (
        <button
          className="banner"
          onClick={() => {
            setFilter('due')
            setView('kanban')
          }}
        >
          ⏰ {dueCount} candidature(s) sans réponse depuis {settings.followUpDays} jours ou plus — voir les relances à
          faire
        </button>
      )}

      {(view === 'kanban' || view === 'list') && (
        <div className="toolbar">
          <input
            id="search"
            className="search"
            type="search"
            placeholder="Rechercher une entreprise, un poste, une note…  ( / )"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <select value={contract} onChange={(event) => setContract(event.target.value)} aria-label="Type de contrat">
            <option value="all">Tous contrats</option>
            {CONTRACTS.map((contractType) => (
              <option key={contractType}>{contractType}</option>
            ))}
          </select>
          <label className="threshold" title="Nombre de jours sans réponse avant de proposer une relance">
            Relance après
            <input
              type="number"
              min={1}
              max={90}
              value={settings.followUpDays}
              onChange={(event) =>
                setSettings({
                  ...settings,
                  followUpDays: Math.max(MIN_FOLLOW_UP_DAYS, Number(event.target.value) || MIN_FOLLOW_UP_DAYS),
                })
              }
            />
            j
          </label>
          <div className="chips" role="group" aria-label="Filtrer par statut">
            {(['all', ...STATUSES.map((status) => status.id), 'due'] as Filter[]).map((chip) => (
              <button
                key={chip}
                className={`chip ${filter === chip ? 'active' : ''} ${chip === 'due' ? 'warn' : ''}`}
                onClick={() => setFilter(chip)}
              >
                {chip === 'all' ? 'Toutes' : chip === 'due' ? '⏰ À relancer' : statusLabel(chip)}
                <span className="chip-count">{countFor(chip)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <main>
        {view === 'letter' ? (
          <AiAssistant
            apps={store.apps}
            selectedId={letterAppId}
            onSelect={setLetterAppId}
            onSave={store.saveDocument}
            onDescription={store.saveDescription}
          />
        ) : store.loaded && store.apps.length === 0 ? (
          <div className="welcome">
            <h2>Bienvenue 👋</h2>
            <p>Suis tes candidatures en Kanban, reçois des rappels de relance et mesure ce qui marche.</p>
            <div className="welcome-actions">
              <button className="btn primary" onClick={() => setForm({ mode: 'new', draft: emptyDraft() })}>
                Ajouter ma première candidature
              </button>
              <button className="btn" onClick={() => store.importMany(demoApplications())}>
                Charger des exemples
              </button>
            </div>
          </div>
        ) : (
          view === 'kanban' && (
            <KanbanBoard
              apps={visible}
              columns={columns}
              followUpDays={settings.followUpDays}
              onMove={store.move}
              onEdit={(app) => setForm({ mode: 'edit', app })}
              onFollowUp={store.followUp}
              onAdd={(status) => setForm({ mode: 'new', draft: { ...emptyDraft(), status } })}
              onLetter={(app) => {
                setLetterAppId(app.id)
                setView('letter')
              }}
            />
          )
        )}
        {view === 'list' && store.apps.length > 0 && (
          <ListView
            apps={visible}
            followUpDays={settings.followUpDays}
            onEdit={(app) => setForm({ mode: 'edit', app })}
            onMove={store.move}
          />
        )}
        {view === 'map' && store.apps.length > 0 && (
          <Suspense fallback={<p className="hint">Chargement de la carte…</p>}>
            <MapView apps={store.apps} onGeo={store.saveGeo} onEdit={(app) => setForm({ mode: 'edit', app })} />
          </Suspense>
        )}
        {view === 'compare' && store.apps.length > 0 && (
          <CompareView apps={store.apps} onGeo={store.saveGeo} onEdit={(app) => setForm({ mode: 'edit', app })} />
        )}
        {view === 'stats' && store.apps.length > 0 && <StatsView apps={store.apps} />}
      </main>

      <footer className="site-footer">
        © 2026 Estelle BOISSERIE · <a href="./legal/index.html">Informations légales</a> · Données enregistrées
        uniquement dans ce navigateur
      </footer>

      {toast && (
        <div className="toast" role="status" onClick={() => setToast(null)}>
          {toast}
        </div>
      )}

      {showBackup && (
        <BackupPanel
          backup={backup}
          count={store.apps.length}
          onImport={() => fileInput.current?.click()}
          onClose={() => setShowBackup(false)}
        />
      )}
      {form && (
        <ApplicationForm
          key={form.mode === 'edit' ? form.app.id : 'new'}
          initial={form.mode === 'edit' ? form.app : form.draft}
          editing={form.mode === 'edit'}
          onSubmit={submitForm}
          onDelete={
            form.mode === 'edit'
              ? () => {
                  if (confirm(`Supprimer la candidature chez ${form.app.company} ?`)) {
                    store.remove(form.app.id)
                    setForm(null)
                  }
                }
              : undefined
          }
          onClose={() => setForm(null)}
        />
      )}
    </div>
  )
}
