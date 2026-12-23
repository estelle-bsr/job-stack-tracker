const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000

/**
 * Formats a date as YYYY-MM-DD in local time.
 * @param now - Date to format (defaults to the current date).
 * @returns The ISO calendar date.
 */
export function today(now: Date = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Counts whole days between two dates.
 * @param from - Start date (YYYY-MM-DD or ISO date-time).
 * @param to - End date (YYYY-MM-DD or ISO date-time).
 * @returns Number of days, negative if `to` is before `from`.
 */
export function daysBetween(from: string, to: string): number {
  const start = Date.UTC(...toDateParts(from))
  const end = Date.UTC(...toDateParts(to))
  return Math.round((end - start) / MILLISECONDS_PER_DAY)
}

/**
 * Splits a date string into the arguments expected by `Date.UTC`.
 * @param isoDate - YYYY-MM-DD or ISO date-time.
 * @returns [year, zero-based month, day].
 */
function toDateParts(isoDate: string): [number, number, number] {
  const [year, month, day] = isoDate.slice(0, 10).split('-').map(Number)
  return [year, month - 1, day]
}

/**
 * Formats a date for display (DD/MM/YYYY).
 * @param isoDate - YYYY-MM-DD or ISO date-time, or null.
 * @returns The French date, or an em dash when empty.
 */
export function formatDate(isoDate: string | null): string {
  if (!isoDate) return '—'
  const [year, month, day] = isoDate.slice(0, 10).split('-')
  return `${day}/${month}/${year}`
}
