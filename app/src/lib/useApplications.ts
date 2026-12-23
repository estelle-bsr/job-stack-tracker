import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createApplication,
  markFollowedUp,
  setDescription,
  setDocument,
  setGeo,
  updateApplication,
  withStatus,
} from './applications'
import { localRepository, type ApplicationRepository } from './storage'
import type { Application, ApplicationDraft, Geo, Status } from './types'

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

  /**
   * Replaces one application with a changed copy.
   * @param id - Application id.
   * @param change - Builds the new version from the current one.
   */
  const updateOne = useCallback((id: string, change: (application: Application) => Application) => {
    setApplications((list) => list.map((application) => (application.id === id ? change(application) : application)))
  }, [])

  return {
    apps: applications,
    loaded,
    add: useCallback((draft: ApplicationDraft) => setApplications((list) => [createApplication(draft), ...list]), []),
    update: useCallback(
      (id: string, draft: ApplicationDraft) => updateOne(id, (application) => updateApplication(application, draft)),
      [updateOne],
    ),
    move: useCallback(
      (id: string, status: Status) => updateOne(id, (application) => withStatus(application, status)),
      [updateOne],
    ),
    followUp: useCallback((id: string) => updateOne(id, markFollowedUp), [updateOne]),
    saveDocument: useCallback(
      (id: string, kind: 'letter' | 'cv', text: string) =>
        updateOne(id, (application) => setDocument(application, kind, text)),
      [updateOne],
    ),
    saveGeo: useCallback(
      (id: string, geo: Geo | null) => updateOne(id, (application) => setGeo(application, geo)),
      [updateOne],
    ),
    saveDescription: useCallback(
      (id: string, text: string) => updateOne(id, (application) => setDescription(application, text)),
      [updateOne],
    ),
    remove: useCallback(
      (id: string) => setApplications((list) => list.filter((application) => application.id !== id)),
      [],
    ),
    importMany: useCallback((incoming: Application[]) => {
      setApplications((list) => {
        const byId = new Map(list.map((application) => [application.id, application]))
        for (const application of incoming) byId.set(application.id, application)
        return [...byId.values()]
      })
    }, []),
  }
}
