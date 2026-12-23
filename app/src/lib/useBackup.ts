import { useCallback, useEffect, useRef, useState } from 'react'
import {
  askPermission,
  autoFileSupported,
  chooseFile,
  filePermission,
  forgetHandle,
  loadBackupState,
  loadHandle,
  needsReminder,
  persistStatus,
  requestPersist,
  saveBackupState,
  snoozeDate,
  writeFile,
  type BackupState,
  type FileHandle,
  type PersistStatus,
} from './backup'
import { today } from './dates'
import { download, toJSON } from './io'
import type { Application } from './types'

/** off: no file chosen · active: file updated on every change · paused: access to grant again with a click. */
export type AutoFileStatus = 'off' | 'active' | 'paused'

/** Delay after the last change before writing the backup file. */
const WRITE_DELAY_MS = 1000
const AUTO_FILE_SUGGESTED_NAME = 'job-stack-tracker-sauvegarde.json'

/**
 * @param error - Anything thrown.
 * @returns A message to display.
 */
const messageOf = (error: unknown): string => (error as Error).message || String(error)

/**
 * Protects the data: persistent storage, backup reminder, manual and automatic backups.
 * @param applications - All applications.
 * @param loaded - True once the applications are loaded from storage.
 * @returns Backup state, statuses, and the actions used by the backup panel and banners.
 */
export function useBackup(applications: Application[], loaded: boolean) {
  const [state, setState] = useState<BackupState>(loadBackupState)
  const [persist, setPersist] = useState<PersistStatus | null>(null)
  const [auto, setAuto] = useState<AutoFileStatus>('off')
  const [autoError, setAutoError] = useState('')
  const fileHandle = useRef<FileHandle | null>(null)
  const applicationsRef = useRef(applications)

  // Declared first: the effects below (file writes) always read the current list.
  useEffect(() => {
    applicationsRef.current = applications
  }, [applications])

  /**
   * Merges changes into the backup state and saves it.
   * @param changes - Fields to update.
   */
  const updateState = useCallback((changes: Partial<BackupState>) => {
    setState((current) => {
      const next = { ...current, ...changes }
      saveBackupState(next)
      return next
    })
  }, [])

  // Persistent storage: check it, and request it once as soon as there is data to protect.
  const hasApplications = applications.length > 0
  useEffect(() => {
    if (!loaded) return
    void persistStatus().then((status) => {
      setPersist(status)
      if (status === 'not-persisted' && hasApplications && !state.persistAsked) {
        updateState({ persistAsked: true })
        void requestPersist().then(setPersist)
      }
    })
  }, [loaded, hasApplications, state.persistAsked, updateState])

  // Date of the last change (the first run is the initial load, not a change).
  const isInitialLoad = useRef(true)
  useEffect(() => {
    if (!loaded) return
    if (isInitialLoad.current) {
      isInitialLoad.current = false
      return
    }
    updateState({ lastChangeAt: new Date().toISOString() })
  }, [applications, loaded, updateState])

  // A backup file chosen during a previous visit.
  useEffect(() => {
    if (!autoFileSupported()) return
    void loadHandle().then(async (handle) => {
      if (!handle) return
      fileHandle.current = handle
      setAuto((await filePermission(handle)) === 'granted' ? 'active' : 'paused')
    })
  }, [])

  /** Writes all applications to the automatic backup file, if one is set up. */
  const writeNow = useCallback(async () => {
    if (!fileHandle.current) return
    try {
      await writeFile(fileHandle.current, toJSON(applicationsRef.current))
      setAutoError('')
      updateState({ lastBackupAt: new Date().toISOString(), autoFileName: fileHandle.current.name })
    } catch (error) {
      // File deleted or moved, disk full, access revoked…
      setAutoError(messageOf(error))
      setAuto('paused')
    }
  }, [updateState])

  useEffect(() => {
    if (!loaded || auto !== 'active') return
    const timer = setTimeout(() => void writeNow(), WRITE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [applications, loaded, auto, writeNow])

  /** Downloads a JSON backup and records it as the last backup. */
  const downloadBackup = useCallback(() => {
    download(`candidatures-${today()}.json`, toJSON(applicationsRef.current), 'application/json')
    updateState({ lastBackupAt: new Date().toISOString(), snoozedUntil: null })
  }, [updateState])

  /**
   * Lets the user choose the backup file (ideally in a synced folder) and writes it at once.
   * @returns True if automatic backup is now active.
   */
  const enableAuto = useCallback(async () => {
    setAutoError('')
    try {
      const handle = await chooseFile(AUTO_FILE_SUGGESTED_NAME)
      if (!handle) return false
      fileHandle.current = handle
      setAuto('active')
      updateState({ autoFileName: handle.name, snoozedUntil: null })
      await writeNow()
      return true
    } catch (error) {
      setAutoError(messageOf(error))
      return false
    }
  }, [updateState, writeNow])

  /**
   * Grants file access again after a browser restart; must be called from a click.
   * @returns True if automatic backup is active again.
   */
  const resumeAuto = useCallback(async () => {
    if (!fileHandle.current || !(await askPermission(fileHandle.current))) return false
    setAuto('active')
    await writeNow()
    return true
  }, [writeNow])

  /** Stops automatic backup (the file stays on disk). */
  const stopAuto = useCallback(async () => {
    fileHandle.current = null
    setAuto('off')
    setAutoError('')
    updateState({ autoFileName: null })
    await forgetHandle()
  }, [updateState])

  /** Hides the reminder for a few days. */
  const snooze = useCallback(() => updateState({ snoozedUntil: snoozeDate() }), [updateState])

  /** Requests persistent storage again. */
  const retryPersist = useCallback(async () => setPersist(await requestPersist()), [])

  return {
    state,
    persist,
    auto,
    autoError,
    autoSupported: autoFileSupported(),
    reminder: loaded && auto !== 'active' && needsReminder(state, applications.length),
    downloadBackup,
    enableAuto,
    resumeAuto,
    stopAuto,
    snooze,
    retryPersist,
  }
}

export type Backup = ReturnType<typeof useBackup>
