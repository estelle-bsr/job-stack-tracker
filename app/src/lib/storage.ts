import { normalizeApplication } from './applications'
import type { Application } from './types'

/**
 * Persistence layer. The app only talks to this interface, so another backend
 * (Supabase, Firebase…) can replace `localRepository` without touching the UI.
 */
export interface ApplicationRepository {
  /** Reads every saved application. */
  load(): Promise<Application[]>
  /** Replaces the saved applications with `applications`. */
  save(applications: Application[]): Promise<void>
}

const APPLICATIONS_KEY = 'job-stack-tracker:applications'
const SETTINGS_KEY = 'job-stack-tracker:settings'
const DEFAULT_FOLLOW_UP_DAYS = 10

/** Repository backed by the browser's localStorage. */
export const localRepository: ApplicationRepository = {
  /**
   * @returns Saved applications; invalid entries are skipped.
   */
  async load() {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(APPLICATIONS_KEY) ?? '[]')
      if (!Array.isArray(stored)) return []
      return stored
        .map((entry) => normalizeApplication(entry))
        .filter((application): application is Application => application !== null)
    } catch {
      return []
    }
  },
  /**
   * Saves all applications.
   * @param applications - Applications to save.
   */
  async save(applications) {
    localStorage.setItem(APPLICATIONS_KEY, JSON.stringify(applications))
  },
}

export interface Settings {
  /** Days without answer after which a follow-up is suggested. */
  followUpDays: number
}

/**
 * Reads the user settings.
 * @returns Saved settings merged over the defaults.
 */
export function loadSettings(): Settings {
  try {
    return { followUpDays: DEFAULT_FOLLOW_UP_DAYS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') }
  } catch {
    return { followUpDays: DEFAULT_FOLLOW_UP_DAYS }
  }
}

/**
 * Saves the user settings.
 * @param settings - Settings to store.
 */
export function saveSettings(settings: Settings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
}
