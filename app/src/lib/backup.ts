/*
 * Data protection (everything is stored in the browser):
 * 1. "persistent" storage requested from the browser, so it does not evict the data on its own;
 * 2. reminder when changes have not been backed up for a while;
 * 3. automatic backup into a file chosen by the user (Chrome / Edge: File System Access API).
 */

const STATE_KEY = 'job-stack-tracker:backup'
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000

/** Remind when the last backup is older than this and changes were made since. */
export const REMIND_DAYS = 7
/** Without any backup, remind from this number of applications. */
const REMIND_MIN_APPLICATIONS = 3
/** "Plus tard" postpones the reminder by this many days. */
const SNOOZE_DAYS = 3

export interface BackupState {
  /** Last backup (JSON download or automatic file write), ISO date-time. */
  lastBackupAt: string | null
  /** Last change to the applications, ISO date-time. */
  lastChangeAt: string | null
  snoozedUntil: string | null
  /** Name of the automatic backup file (the file handle itself is kept in IndexedDB). */
  autoFileName: string | null
  /** Persistent storage was already requested (Firefox shows a question: it is asked only once). */
  persistAsked: boolean
}

const EMPTY_STATE: BackupState = {
  lastBackupAt: null,
  lastChangeAt: null,
  snoozedUntil: null,
  autoFileName: null,
  persistAsked: false,
}

/**
 * Reads the backup state.
 * @returns The saved state merged over empty values.
 */
export function loadBackupState(): BackupState {
  try {
    return { ...EMPTY_STATE, ...JSON.parse(localStorage.getItem(STATE_KEY) ?? '{}') }
  } catch {
    return { ...EMPTY_STATE }
  }
}

/**
 * Saves the backup state.
 * @param state - State to store.
 */
export function saveBackupState(state: BackupState): void {
  localStorage.setItem(STATE_KEY, JSON.stringify(state))
}

/**
 * Tells whether the backup reminder should be shown.
 * @param state - Backup state.
 * @param applicationCount - Number of applications.
 * @param now - Reference date (defaults to now).
 * @returns True if the user should back up.
 */
export function needsReminder(state: BackupState, applicationCount: number, now = new Date()): boolean {
  if (applicationCount === 0) return false
  if (state.snoozedUntil && now < new Date(state.snoozedUntil)) return false
  if (!state.lastBackupAt) return applicationCount >= REMIND_MIN_APPLICATIONS
  const hasUnsavedChanges = !!state.lastChangeAt && new Date(state.lastChangeAt) > new Date(state.lastBackupAt)
  const backupAge = now.getTime() - new Date(state.lastBackupAt).getTime()
  return hasUnsavedChanges && backupAge >= REMIND_DAYS * MILLISECONDS_PER_DAY
}

/**
 * @param now - Reference date (defaults to now).
 * @returns The ISO date-time until which a postponed reminder stays hidden.
 */
export const snoozeDate = (now = new Date()): string =>
  new Date(now.getTime() + SNOOZE_DAYS * MILLISECONDS_PER_DAY).toISOString()

/**
 * Describes how long ago something happened.
 * @param isoDate - ISO date-time.
 * @param now - Reference date (defaults to now).
 * @returns "aujourd'hui à 14:05", "hier" or "il y a 12 jours".
 */
export function ago(isoDate: string, now = new Date()): string {
  const days = Math.floor((now.getTime() - new Date(isoDate).getTime()) / MILLISECONDS_PER_DAY)
  if (days <= 0) {
    return `aujourd'hui à ${new Date(isoDate).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
  }
  return days === 1 ? 'hier' : `il y a ${days} jours`
}

/* ---------- Persistent storage ---------- */

export type PersistStatus = 'persisted' | 'not-persisted' | 'unsupported'

/**
 * @returns Whether the browser has granted persistent storage.
 */
export async function persistStatus(): Promise<PersistStatus> {
  if (!navigator.storage?.persisted) return 'unsupported'
  return (await navigator.storage.persisted()) ? 'persisted' : 'not-persisted'
}

/**
 * Asks the browser not to evict the data on its own (Chrome decides silently, Firefox asks the user).
 * @returns The resulting status.
 */
export async function requestPersist(): Promise<PersistStatus> {
  if (!navigator.storage?.persist) return 'unsupported'
  return (await navigator.storage.persist()) ? 'persisted' : 'not-persisted'
}

/* ---------- Automatic file backup (Chrome / Edge) ---------- */

/** Parts of the File System Access API missing from TypeScript's DOM types. */
type Permission = 'granted' | 'denied' | 'prompt'
interface FileHandle extends FileSystemFileHandle {
  queryPermission(options: { mode: 'readwrite' }): Promise<Permission>
  requestPermission(options: { mode: 'readwrite' }): Promise<Permission>
}
type SaveFilePicker = (options: {
  suggestedName: string
  types: { description: string; accept: Record<string, string[]> }[]
}) => Promise<FileHandle>

const DATABASE_NAME = 'job-stack-tracker'
const DATABASE_VERSION = 1
const HANDLE_STORE = 'handles'
const HANDLE_KEY = 'backupFile'
const READ_WRITE = { mode: 'readwrite' } as const

/**
 * @returns The browser's save-file picker, if it has one.
 */
const savePicker = (): SaveFilePicker | undefined =>
  (window as unknown as { showSaveFilePicker?: SaveFilePicker }).showSaveFilePicker

/**
 * @returns False in Firefox, Safari, mobile browsers, and outside a secure context (https or localhost).
 */
export const autoFileSupported = (): boolean => typeof savePicker() === 'function' && window.isSecureContext

/**
 * Opens the IndexedDB database that keeps the file handle (handles cannot go in localStorage).
 * @returns The database.
 */
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const openRequest = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)
    openRequest.onupgradeneeded = () => openRequest.result.createObjectStore(HANDLE_STORE)
    openRequest.onsuccess = () => resolve(openRequest.result)
    openRequest.onerror = () => reject(openRequest.error)
  })
}

/**
 * Runs one request on the handle store.
 * @param mode - Transaction mode.
 * @param makeRequest - Builds the request from the store.
 * @returns The request result.
 */
async function runInStore<T>(mode: IDBTransactionMode, makeRequest: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const database = await openDatabase()
  return new Promise((resolve, reject) => {
    const storeRequest = makeRequest(database.transaction(HANDLE_STORE, mode).objectStore(HANDLE_STORE))
    storeRequest.onsuccess = () => resolve(storeRequest.result as T)
    storeRequest.onerror = () => reject(storeRequest.error)
  })
}

/**
 * @returns The backup file chosen during a previous visit, if any.
 */
export const loadHandle = (): Promise<FileHandle | undefined> =>
  runInStore<FileHandle | undefined>('readonly', (store) => store.get(HANDLE_KEY)).catch(() => undefined)

/**
 * Forgets the backup file (the file itself is kept on disk).
 * @returns Resolves once forgotten (errors are ignored).
 */
export const forgetHandle = (): Promise<unknown> =>
  runInStore('readwrite', (store) => store.delete(HANDLE_KEY)).catch(() => undefined)

/**
 * Lets the user choose the backup file; must be called from a click.
 * @param suggestedName - Default file name.
 * @returns The file, or null if the user cancelled.
 */
export async function chooseFile(suggestedName: string): Promise<FileHandle | null> {
  const showPicker = savePicker()
  if (!showPicker) return null
  try {
    const handle = await showPicker({
      suggestedName,
      types: [{ description: 'Sauvegarde du tracker (JSON)', accept: { 'application/json': ['.json'] } }],
    })
    await runInStore('readwrite', (store) => store.put(handle, HANDLE_KEY))
    return handle
  } catch (error) {
    if ((error as DOMException).name === 'AbortError') return null
    throw error
  }
}

/**
 * After a browser restart the permission is 'prompt': a click must call `askPermission`.
 * @param handle - Backup file.
 * @returns Current write permission.
 */
export const filePermission = (handle: FileHandle): Promise<Permission> => handle.queryPermission(READ_WRITE)

/**
 * Asks again for write access; must be called from a click.
 * @param handle - Backup file.
 * @returns True if access was granted.
 */
export const askPermission = async (handle: FileHandle): Promise<boolean> =>
  (await handle.requestPermission(READ_WRITE)) === 'granted'

/**
 * Replaces the content of the backup file.
 * @param handle - Backup file.
 * @param content - New content.
 */
export async function writeFile(handle: FileHandle, content: string): Promise<void> {
  const writable = await handle.createWritable()
  await writable.write(content)
  await writable.close()
}

export type { FileHandle }
