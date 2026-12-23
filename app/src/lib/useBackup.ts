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
import { isDemo } from './demo'
import { download, toJSON } from './io'
import type { Application } from './types'

/** off: no file chosen · active: file updated on every change · paused: access to grant again with a click. */
type AutoFileStatus = 'off' | 'active' | 'paused'

/** Delay after the last change before writing the backup file. */
const WRITE_DELAY_MS = 1000
const AUTO_FILE_SUGGESTED_NAME = 'job-stack-tracker-sauvegarde.json'

/**
 * @param error - Anything thrown.
 * @returns A message to display.
 */
const messageOf = (error: unknown): string => (error as Error).message || String(error)

type UpdateState = (changes: Partial<BackupState>) => void

/**
 * Holds the backup state and saves every change to it.
 * @returns The state and a function that merges changes into it.
 */
function useBackupState() {
  const [state, setState] = useState<BackupState>(loadBackupState)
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
  return { state, updateState }
}

/**
 * Checks persistent storage, and requests it once as soon as there is data to protect.
 * @param loaded - True once the applications are loaded.
 * @param hasApplications - True if there is at least one application.
 * @param persistAsked - True if the request was already made.
 * @param updateState - Saves changes to the backup state.
 * @returns The storage status and a function to request it again.
 */
function usePersistentStorage(
  loaded: boolean,
  hasApplications: boolean,
  persistAsked: boolean,
  updateState: UpdateState,
) {
  const [persist, setPersist] = useState<PersistStatus | null>(null)
  useEffect(() => {
    if (!loaded) return
    void persistStatus().then((status) => {
      setPersist(status)
      if (status === 'not-persisted' && hasApplications && !persistAsked) {
        updateState({ persistAsked: true })
        void requestPersist().then(setPersist)
      }
    })
  }, [loaded, hasApplications, persistAsked, updateState])

  /** Requests persistent storage again. */
  const retryPersist = useCallback(async () => setPersist(await requestPersist()), [])
  return { persist, retryPersist }
}

/**
 * Records the date of the last change (the first run is the initial load, not a change).
 * @param applications - All applications.
 * @param loaded - True once the applications are loaded.
 * @param updateState - Saves changes to the backup state.
 */
function useLastChangeDate(applications: Application[], loaded: boolean, updateState: UpdateState) {
  const isInitialLoad = useRef(true)
  useEffect(() => {
    if (!loaded) return
    if (isInitialLoad.current) {
      isInitialLoad.current = false
      return
    }
    updateState({ lastChangeAt: new Date().toISOString() })
  }, [applications, loaded, updateState])
}

/**
 * Writes the automatic backup file shortly after each change, once a file is chosen.
 * @param applications - All applications.
 * @param loaded - True once the applications are loaded.
 * @param updateState - Saves changes to the backup state.
 * @returns The file, its status, the last error, and a function that writes it now.
 */
function useAutoFileWriter(applications: Application[], loaded: boolean, updateState: UpdateState) {
  const [auto, setAuto] = useState<AutoFileStatus>('off')
  const [autoError, setAutoError] = useState('')
  const fileHandle = useRef<FileHandle | null>(null)
  const applicationsRef = useRef(applications)

  // Declared first: the effects below (file writes) always read the current list.
  useEffect(() => {
    applicationsRef.current = applications
  }, [applications])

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

  /**
   * Remembers the backup file to write to (null: none).
   * @param handle - Chosen file.
   */
  const setFile = useCallback((handle: FileHandle | null) => {
    fileHandle.current = handle
  }, [])
  /**
   * @returns The backup file in use, or null.
   */
  const currentFile = useCallback(() => fileHandle.current, [])
  /**
   * @returns The applications as they are now.
   */
  const currentApplications = useCallback(() => applicationsRef.current, [])

  return { auto, setAuto, autoError, setAutoError, setFile, currentFile, currentApplications, writeNow }
}

/**
 * Turns the automatic backup file on, back on, or off.
 * @param writer - The automatic backup file, from useAutoFileWriter.
 * @param updateState - Saves changes to the backup state.
 * @returns The three actions.
 */
function useAutoFileActions(writer: ReturnType<typeof useAutoFileWriter>, updateState: UpdateState) {
  const { setAuto, setAutoError, setFile, currentFile, writeNow } = writer

  /**
   * Lets the user choose the backup file (ideally in a synced folder) and writes it at once.
   * @returns True if automatic backup is now active.
   */
  const enableAuto = useCallback(async () => {
    setAutoError('')
    try {
      const handle = await chooseFile(AUTO_FILE_SUGGESTED_NAME)
      if (!handle) return false
      setFile(handle)
      setAuto('active')
      updateState({ autoFileName: handle.name, snoozedUntil: null })
      await writeNow()
      return true
    } catch (error) {
      setAutoError(messageOf(error))
      return false
    }
  }, [setFile, setAuto, setAutoError, updateState, writeNow])

  /**
   * Grants file access again after a browser restart; must be called from a click.
   * @returns True if automatic backup is active again.
   */
  const resumeAuto = useCallback(async () => {
    const handle = currentFile()
    if (!handle || !(await askPermission(handle))) return false
    setAuto('active')
    await writeNow()
    return true
  }, [currentFile, setAuto, writeNow])

  /** Stops automatic backup (the file stays on disk). */
  const stopAuto = useCallback(async () => {
    setFile(null)
    setAuto('off')
    setAutoError('')
    updateState({ autoFileName: null })
    await forgetHandle()
  }, [setFile, setAuto, setAutoError, updateState])

  return { enableAuto, resumeAuto, stopAuto }
}

/**
 * Protects the data: persistent storage, backup reminder, manual and automatic backups.
 * @param applications - All applications.
 * @param loaded - True once the applications are loaded from storage.
 * @returns Backup state, statuses, and the actions used by the backup panel and banners.
 */
export function useBackup(applications: Application[], loaded: boolean) {
  const { state, updateState } = useBackupState()
  const { persist, retryPersist } = usePersistentStorage(
    loaded,
    applications.length > 0,
    state.persistAsked,
    updateState,
  )
  useLastChangeDate(applications, loaded, updateState)
  const writer = useAutoFileWriter(applications, loaded, updateState)
  const { enableAuto, resumeAuto, stopAuto } = useAutoFileActions(writer, updateState)
  const { auto, autoError, currentApplications } = writer

  /** Downloads a JSON backup and records it as the last backup. */
  const downloadBackup = useCallback(() => {
    download(`candidatures-${today()}.json`, toJSON(currentApplications()), 'application/json')
    updateState({ lastBackupAt: new Date().toISOString(), snoozedUntil: null })
  }, [currentApplications, updateState])

  /** Hides the reminder for a few days. */
  const snooze = useCallback(() => updateState({ snoozedUntil: snoozeDate() }), [updateState])

  return {
    state,
    persist,
    auto,
    autoError,
    autoSupported: autoFileSupported(),
    reminder:
      loaded &&
      auto !== 'active' &&
      needsReminder(state, applications.filter((application) => !isDemo(application)).length),
    downloadBackup,
    enableAuto,
    resumeAuto,
    stopAuto,
    snooze,
    retryPersist,
  }
}

export type Backup = ReturnType<typeof useBackup>
