import { describe, expect, it } from 'vitest'
import { needsReminder, REMIND_DAYS, type BackupState } from './backup'

const base: BackupState = {
  lastBackupAt: null,
  lastChangeAt: null,
  snoozedUntil: null,
  autoFileName: null,
  persistAsked: false,
}
const now = new Date('2026-12-19T12:00:00Z')
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString()

describe('needsReminder', () => {
  it('does not remind without applications or with few never-saved ones', () => {
    expect(needsReminder(base, 0, now)).toBe(false)
    expect(needsReminder(base, 2, now)).toBe(false)
  })
  it('reminds from 3 applications when nothing was ever saved', () => {
    expect(needsReminder(base, 3, now)).toBe(true)
  })
  it('reminds when the backup is old AND changes followed', () => {
    const old = { ...base, lastBackupAt: daysAgo(REMIND_DAYS + 1) }
    expect(needsReminder({ ...old, lastChangeAt: daysAgo(1) }, 5, now)).toBe(true)
    expect(needsReminder({ ...old, lastChangeAt: daysAgo(REMIND_DAYS + 2) }, 5, now)).toBe(false)
    expect(needsReminder({ ...base, lastBackupAt: daysAgo(2), lastChangeAt: daysAgo(1) }, 5, now)).toBe(false)
  })
  it('honors "Plus tard"', () => {
    expect(needsReminder({ ...base, snoozedUntil: daysAgo(-1) }, 5, now)).toBe(false)
    expect(needsReminder({ ...base, snoozedUntil: daysAgo(1) }, 5, now)).toBe(true)
  })
})
