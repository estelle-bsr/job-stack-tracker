import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import {
  createApplication,
  markFollowedUp,
  setDescription,
  setDocument,
  setGeo,
  updateApplication,
  withStatus,
} from './applications'
import { isDemo } from './demo'
import { localRepository, type ApplicationRepository } from './storage'
import type { Application, ApplicationDraft, Geo, Status } from './types'

type SetApplications = Dispatch<SetStateAction<Application[]>>

/**
 * Builds one action per kind of change. They only use the state setter, so they never change.
 * @param setApplications - State setter of the applications.
 * @returns The actions.
 */
function buildActions(setApplications: SetApplications) {
  /**
   * Replaces one application with a changed copy.
   * @param id - Application id.
   * @param change - Builds the new version from the current one.
   */
  const updateOne = (id: string, change: (application: Application) => Application) => {
    setApplications((list) => list.map((application) => (application.id === id ? change(application) : application)))
  }
  return {
    add: (draft: ApplicationDraft) => setApplications((list) => [createApplication(draft), ...list]),
    update: (id: string, draft: ApplicationDraft) =>
      updateOne(id, (application) => updateApplication(application, draft)),
    move: (id: string, status: Status) => updateOne(id, (application) => withStatus(application, status)),
    followUp: (id: string) => updateOne(id, markFollowedUp),
    saveDocument: (id: string, kind: 'letter' | 'cv', text: string) =>
      updateOne(id, (application) => setDocument(application, kind, text)),
    saveGeo: (id: string, geo: Geo | null) => updateOne(id, (application) => setGeo(application, geo)),
    saveDescription: (id: string, text: string) => updateOne(id, (application) => setDescription(application, text)),
    remove: (id: string) => setApplications((list) => list.filter((application) => application.id !== id)),
    removeDemo: () => setApplications((list) => list.filter((application) => !isDemo(application))),
    importMany: (incoming: Application[]) =>
      setApplications((list) => {
        const byId = new Map(list.map((application) => [application.id, application]))
        for (const application of incoming) byId.set(application.id, application)
        return [...byId.values()]
      }),
  }
}

/**
 * Holds the applications, saves every change and stays in sync with other open tabs.
 * @param repository - Where data is stored (localStorage by default).
 * @returns The applications, a `loaded` flag, and one action per kind of change.
 */
export function useApplications(repository: ApplicationRepository = localRepository) {
  const [applications, setApplications] = useState<Application[]>([])
  const [loaded, setLoaded] = useState(false)
  const repositoryRef = useRef(repository)

  useEffect(() => {
    void repositoryRef.current.load().then((list) => {
      setApplications(list)
      setLoaded(true)
    })
  }, [])

  useEffect(() => {
    if (loaded) void repositoryRef.current.save(applications)
  }, [applications, loaded])

  // Another tab (or the browser extension) changed the data.
  useEffect(() => {
    /** Reloads the applications saved by another tab. */
    const reload = () => {
      void repositoryRef.current.load().then(setApplications)
    }
    window.addEventListener('storage', reload)
    return () => window.removeEventListener('storage', reload)
  }, [])

  const actions = useMemo(() => buildActions(setApplications), [])
  return { apps: applications, loaded, ...actions }
}
