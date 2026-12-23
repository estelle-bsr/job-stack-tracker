import { useEffect, useRef, useState } from 'react'
import { ApplicationForm } from './components/ApplicationForm'
import { BackupBanner, DemoBanner, FollowUpBanner } from './components/Banners'
import { BackupPanel } from './components/BackupPanel'
import { MainView } from './components/MainView'
import { Toolbar } from './components/Toolbar'
import { TopBar } from './components/TopBar'
import { emptyDraft } from './lib/applications'
import { today } from './lib/dates'
import { isDemo } from './lib/demo'
import { download, importFile, toCSV } from './lib/io'
import { loadSettings, saveSettings } from './lib/storage'
import type { Application, ApplicationDraft } from './lib/types'
import { useApplications } from './lib/useApplications'
import { useBackup } from './lib/useBackup'
import { useFilters } from './lib/useFilters'
import { useIncomingOffer } from './lib/useIncomingOffer'
import { VIEWS, type View } from './lib/views'

type Store = ReturnType<typeof useApplications>
type FormState = { mode: 'new'; draft: ApplicationDraft } | { mode: 'edit'; app: Application } | null

const TOAST_DURATION_MS = 4500

/**
 * @returns The view named in the URL hash, or the Kanban board.
 */
function initialView(): View {
  const hash = window.location.hash.slice(1)
  return VIEWS.find((view) => view === hash) ?? 'kanban'
}

/**
 * Current view, kept in the URL hash so that a reload stays on the same page.
 * @returns The view and its setter.
 */
function useView() {
  const [view, setViewState] = useState<View>(initialView)
  /**
   * Switches view and records it in the address.
   * @param nextView - View to show.
   */
  const setView = (nextView: View) => {
    setViewState(nextView)
    window.history.replaceState(null, '', nextView === 'kanban' ? window.location.pathname : `#${nextView}`)
  }
  return [view, setView] as const
}

/**
 * Short message at the bottom of the screen, hidden after a few seconds.
 * @returns The message and its setter.
 */
function useToast() {
  const [toast, setToast] = useState<string | null>(null)
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), TOAST_DURATION_MS)
    return () => clearTimeout(timer)
  }, [toast])
  return [toast, setToast] as const
}

/**
 * Keyboard shortcuts: "n" new application, "/" search (ignored while typing in a field).
 * @param onNew - Opens an empty form.
 */
function useShortcuts(onNew: () => void) {
  const onNewRef = useRef(onNew)
  useEffect(() => {
    onNewRef.current = onNew
  }, [onNew])
  useEffect(() => {
    /**
     * Handles the keyboard shortcuts, except while typing in a field.
     * @param event - Key pressed.
     */
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest('input, textarea, select, dialog')) return
      if (event.key === 'n') {
        event.preventDefault()
        onNewRef.current()
      }
      if (event.key === '/') {
        event.preventDefault()
        document.getElementById('search')?.focus()
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])
}

/**
 * Imports a JSON or CSV file after confirmation.
 * @param file - File picked by the user.
 * @param store - Applications and their actions.
 */
async function importApplications(file: File, store: Store) {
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
 * The application form, for a new or an existing application.
 * @param props - Form state, applications and close action.
 * @param props.form - What the form shows.
 * @param props.store - Applications and their actions.
 * @param props.onClose - Closes the form.
 * @returns The dialog.
 */
function FormDialog({ form, store, onClose }: { form: NonNullable<FormState>; store: Store; onClose: () => void }) {
  const editing = form.mode === 'edit'
  /**
   * Saves the form: creates or updates the application.
   * @param draft - Form value.
   */
  const submit = (draft: ApplicationDraft) => {
    if (editing) store.update(form.app.id, draft)
    else store.add(draft)
    onClose()
  }
  /** Deletes the application after confirmation. */
  const remove = () => {
    if (editing && confirm(`Supprimer la candidature chez ${form.app.company} ?`)) {
      store.remove(form.app.id)
      onClose()
    }
  }
  return (
    <ApplicationForm
      key={editing ? form.app.id : 'new'}
      initial={editing ? form.app : form.draft}
      editing={editing}
      onSubmit={submit}
      onDelete={editing ? remove : undefined}
      onClose={onClose}
    />
  )
}

/**
 * Form, toast message and backup panel: what is shown above the page.
 * @returns Their states and setters.
 */
function useOverlays() {
  const [form, setForm] = useState<FormState>(null)
  const [toast, setToast] = useToast()
  const [showBackup, setShowBackup] = useState(false)
  return { form, setForm, toast, setToast, showBackup, setShowBackup }
}

/**
 * All the state of the application, and the actions that open forms and pages.
 * @returns The state, its setters and the actions.
 */
function useAppState() {
  const store = useApplications()
  const backup = useBackup(store.apps, store.loaded)
  const [view, setView] = useView()
  const [settings, setSettings] = useState(loadSettings)
  const filters = useFilters(store.apps, settings.followUpDays)
  const overlays = useOverlays()
  const { setForm, setToast } = overlays
  const [letterAppId, setLetterAppId] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  useEffect(() => saveSettings(settings), [settings])

  const actions = {
    onEdit: (app: Application) => setForm({ mode: 'edit', app }),
    onNew: (draft: Partial<ApplicationDraft> = {}) => setForm({ mode: 'new', draft: { ...emptyDraft(), ...draft } }),
    onLetter: (app: Application) => {
      setLetterAppId(app.id)
      setView('letter')
    },
    onImport: () => fileInput.current?.click(),
  }
  useShortcuts(actions.onNew)
  useIncomingOffer(store, { onToast: setToast, onEdit: actions.onEdit, onNew: (draft) => actions.onNew(draft) })
  return {
    ...overlays,
    store,
    backup,
    view,
    setView,
    settings,
    setSettings,
    filters,
    letterAppId,
    setLetterAppId,
    fileInput,
    actions,
  }
}

type AppState = ReturnType<typeof useAppState>

/**
 * Hidden file input used by the "Importer" buttons.
 * @param props - Application state.
 * @param props.app - Application state.
 * @returns The input.
 */
function ImportInput({ app }: { app: AppState }) {
  return (
    <input
      ref={app.fileInput}
      type="file"
      accept=".json,.csv"
      hidden
      onChange={(event) => {
        const file = event.target.files?.[0]
        if (file) void importApplications(file, app.store)
        event.target.value = ''
      }}
    />
  )
}

/**
 * Backup and follow-up banners.
 * @param props - Application state.
 * @param props.app - Application state.
 * @returns The banners.
 */
function AppBanners({ app }: { app: AppState }) {
  const { backup, store, filters, settings } = app
  return (
    <>
      <DemoBanner count={store.apps.filter(isDemo).length} onClear={store.removeDemo} />
      <BackupBanner backup={backup} count={store.apps.length} onOpenPanel={() => app.setShowBackup(true)} />
      {filters.dueCount > 0 && filters.filter !== 'due' && (
        <FollowUpBanner
          count={filters.dueCount}
          days={settings.followUpDays}
          onShow={() => {
            filters.setFilter('due')
            app.setView('kanban')
          }}
        />
      )}
    </>
  )
}

/**
 * Toast message, backup panel and application form, when open.
 * @param props - Application state.
 * @param props.app - Application state.
 * @returns The open overlays.
 */
function AppOverlays({ app }: { app: AppState }) {
  return (
    <>
      {app.toast && (
        <div className="toast" role="status" onClick={() => app.setToast(null)}>
          {app.toast}
        </div>
      )}
      {app.showBackup && (
        <BackupPanel
          backup={app.backup}
          count={app.store.apps.length}
          onImport={app.actions.onImport}
          onClose={() => app.setShowBackup(false)}
        />
      )}
      {app.form && <FormDialog form={app.form} store={app.store} onClose={() => app.setForm(null)} />}
    </>
  )
}

/**
 * Root component: top bar, banners, filters, current view and dialogs.
 * @returns The whole application.
 */
export default function App() {
  const app = useAppState()
  const { store, view, settings, filters, actions } = app
  return (
    <div className="app">
      <TopBar
        count={store.apps.length}
        view={view}
        onView={app.setView}
        backup={app.backup}
        onBackup={() => app.setShowBackup(true)}
        onExport={() => download(`candidatures-${today()}.csv`, toCSV(store.apps), 'text/csv;charset=utf-8')}
        onImport={actions.onImport}
        onNew={() => actions.onNew()}
      />
      <ImportInput app={app} />
      <AppBanners app={app} />
      {(view === 'kanban' || view === 'list') && (
        <Toolbar filters={filters} settings={settings} onSettings={app.setSettings} />
      )}
      <main>
        <MainView
          view={view}
          store={store}
          visible={filters.visible}
          columns={filters.columns}
          followUpDays={settings.followUpDays}
          letterAppId={app.letterAppId}
          onSelectLetter={app.setLetterAppId}
          {...actions}
        />
      </main>
      <footer className="site-footer">
        © 2026 Estelle BOISSERIE · <a href="./legal/index.html">Informations légales</a> · Données enregistrées
        uniquement dans ce navigateur
      </footer>
      <AppOverlays app={app} />
    </div>
  )
}
