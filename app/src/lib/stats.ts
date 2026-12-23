import { daysBetween, today } from './dates'
import { RESPONSE_STATUSES, STATUSES, type Application, type Status } from './types'

const DAYS_PER_WEEK = 7
const DEFAULT_WEEKS_SHOWN = 8
/** Noon avoids daylight-saving shifts when moving a date by whole days. */
const NOON_HOUR = 12
const INTERVIEW_OR_BETTER: readonly Status[] = ['interview', 'offer']

interface SourceStats {
  source: string
  sent: number
  responded: number
  interviews: number
  responseRate: number
}

export interface Stats {
  total: number
  sent: number
  responded: number
  interviews: number
  offers: number
  responseRate: number
  interviewRate: number
  averageResponseDays: number | null
  byStatus: Record<Status, number>
  bySource: SourceStats[]
  weekly: { week: string; count: number }[]
}

/**
 * Tells whether an application is or has been in one of the given statuses.
 * @param application - The application.
 * @param statuses - Statuses to look for.
 * @returns True if the current status or any past status matches.
 */
function hasReached(application: Application, statuses: readonly Status[]): boolean {
  return statuses.includes(application.status) || application.history.some((change) => statuses.includes(change.status))
}

/**
 * Finds the first answer from the company (interview, offer or rejection).
 * @param application - The application.
 * @returns ISO date-time of the answer, or null.
 */
function firstResponseAt(application: Application): string | null {
  return application.history.find((change) => RESPONSE_STATUSES.includes(change.status))?.at ?? null
}

/**
 * Divides without failing on zero.
 * @param part - Numerator.
 * @param total - Denominator.
 * @returns part / total, or 0 when total is 0.
 */
const ratio = (part: number, total: number): number => (total === 0 ? 0 : part / total)

/**
 * Returns the Monday of the week containing `date`, at noon.
 * @param date - Any date.
 * @returns The Monday.
 */
function mondayOf(date: Date): Date {
  const monday = new Date(date)
  monday.setHours(NOON_HOUR, 0, 0, 0)
  const daysSinceMonday = (monday.getDay() + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK
  monday.setDate(monday.getDate() - daysSinceMonday)
  return monday
}

/**
 * Days between sending an application and its first answer.
 * @param application - A sent application that got an answer.
 * @returns Number of days, or null when a date is missing.
 */
function responseDelay(application: Application): number | null {
  const respondedAt = firstResponseAt(application)
  return respondedAt && application.appliedAt ? daysBetween(application.appliedAt, respondedAt) : null
}

/**
 * Groups sent applications by source, best response rate first.
 * @param sentApplications - Applications that were sent.
 * @returns One entry per source.
 */
function statsBySource(sentApplications: Application[]): SourceStats[] {
  const sources = new Map<string, SourceStats>()
  for (const application of sentApplications) {
    const entry = sources.get(application.source) ?? {
      source: application.source,
      sent: 0,
      responded: 0,
      interviews: 0,
      responseRate: 0,
    }
    entry.sent++
    if (hasReached(application, RESPONSE_STATUSES)) entry.responded++
    if (hasReached(application, INTERVIEW_OR_BETTER)) entry.interviews++
    sources.set(application.source, entry)
  }
  return [...sources.values()]
    .map((entry) => ({ ...entry, responseRate: ratio(entry.responded, entry.sent) }))
    .sort((first, second) => second.responseRate - first.responseRate || second.sent - first.sent)
}

/**
 * Counts applications sent each week, oldest week first.
 * @param sentApplications - Applications that were sent.
 * @param now - Reference date.
 * @param weeks - Number of weeks.
 * @returns The Monday of each week and its count.
 */
function sentPerWeek(sentApplications: Application[], now: Date, weeks: number): Stats['weekly'] {
  const currentMonday = mondayOf(now)
  return Array.from({ length: weeks }, (_, weekIndex) => {
    const weekStart = new Date(currentMonday)
    weekStart.setDate(currentMonday.getDate() - (weeks - 1 - weekIndex) * DAYS_PER_WEEK)
    const weekStartDay = today(weekStart)
    const count = sentApplications.filter((application) => {
      const offset = daysBetween(weekStartDay, application.appliedAt as string)
      return offset >= 0 && offset < DAYS_PER_WEEK
    }).length
    return { week: weekStartDay, count }
  })
}

/**
 * Computes the statistics page figures.
 * @param applications - All applications.
 * @param now - Reference date (defaults to now).
 * @param weeks - Number of weeks in the "sent per week" chart.
 * @returns Totals, rates, average response time, and breakdowns by status, source and week.
 */
export function computeStats(applications: Application[], now = new Date(), weeks = DEFAULT_WEEKS_SHOWN): Stats {
  const sentApplications = applications.filter((application) => application.appliedAt)
  const respondedApplications = sentApplications.filter((application) => hasReached(application, RESPONSE_STATUSES))
  const interviewApplications = sentApplications.filter((application) => hasReached(application, INTERVIEW_OR_BETTER))

  const responseDelays = respondedApplications
    .map(responseDelay)
    .filter((delay): delay is number => delay !== null && delay >= 0)
  const byStatus = Object.fromEntries(STATUSES.map((entry) => [entry.id, 0])) as Record<Status, number>
  for (const application of applications) byStatus[application.status]++

  return {
    total: applications.length,
    sent: sentApplications.length,
    responded: respondedApplications.length,
    interviews: interviewApplications.length,
    offers: sentApplications.filter((application) => hasReached(application, ['offer'])).length,
    responseRate: ratio(respondedApplications.length, sentApplications.length),
    interviewRate: ratio(interviewApplications.length, sentApplications.length),
    averageResponseDays: responseDelays.length
      ? responseDelays.reduce((sum, delay) => sum + delay, 0) / responseDelays.length
      : null,
    byStatus,
    bySource: statsBySource(sentApplications),
    weekly: sentPerWeek(sentApplications, now, weeks),
  }
}
