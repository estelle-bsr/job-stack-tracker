import { daysBetween, today } from './dates'
import { WAITING_STATUSES, type Application } from './types'

export interface FollowUp {
  /** Days since the last contact. */
  days: number
  /** True when the follow-up threshold is reached. */
  due: boolean
}

/**
 * Computes how long an application has been waiting for an answer.
 * @param application - The application.
 * @param thresholdDays - Days without answer after which a follow-up is due.
 * @param now - Reference date (defaults to now).
 * @returns The waiting time, or null if the application is not waiting for an answer.
 */
export function followUpInfo(application: Application, thresholdDays: number, now = new Date()): FollowUp | null {
  if (!WAITING_STATUSES.includes(application.status)) return null
  const lastContact = application.lastContactAt ?? application.appliedAt
  if (!lastContact) return null
  const days = Math.max(0, daysBetween(lastContact, today(now)))
  return { days, due: days >= thresholdDays }
}

/**
 * Tells whether a follow-up is due.
 * @param application - The application.
 * @param thresholdDays - Days without answer after which a follow-up is due.
 * @param now - Reference date (defaults to now).
 * @returns True if the candidate should follow up.
 */
export const isDue = (application: Application, thresholdDays: number, now = new Date()): boolean =>
  followUpInfo(application, thresholdDays, now)?.due ?? false
