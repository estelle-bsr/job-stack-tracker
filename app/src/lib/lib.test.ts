import { describe, expect, it } from 'vitest'
import { createApplication, emptyDraft, markFollowedUp, safeUrl, withStatus } from './applications'
import { findDuplicate, parseIncomingOffer } from './incoming'
import { daysBetween } from './dates'
import { fromCSV, fromJSON, parseCSV, toCSV, toJSON } from './io'
import { followUpInfo } from './reminders'
import { computeStats } from './stats'
import { demoApplications, isDemo } from './demo'

const dateAt = (isoDay: string) => new Date(`${isoDay}T10:00:00`)
const makeApplication = (overrides: Partial<ReturnType<typeof emptyDraft>>, date = '2026-11-01') =>
  createApplication({ ...emptyDraft(), company: 'Acme', position: 'Dev', ...overrides }, dateAt(date))

describe('demo', () => {
  it('marks every sample so that only samples are removed', () => {
    const samples = demoApplications()
    const real = makeApplication({ notes: 'Exemple de démonstration : entreprise fictive.' })
    expect(samples.length).toBeGreaterThan(0)
    expect(samples.every(isDemo)).toBe(true)
    expect([...samples, real].filter((application) => !isDemo(application))).toEqual([real])
    const earlierSample = { ...samples[0], id: 'sans-prefixe' }
    expect(isDemo(earlierSample)).toBe(true)
    expect(isDemo({ ...earlierSample, notes: 'Ma vraie note' })).toBe(false)
  })
})

describe('dates', () => {
  it('counts days', () => {
    expect(daysBetween('2026-11-01', '2026-11-11')).toBe(10)
    expect(daysBetween('2026-11-01T23:00:00Z', '2026-11-02')).toBe(1)
  })
})

describe('statuses', () => {
  it('fills the sending date when moving to "sent"', () => {
    const application = withStatus(makeApplication({}), 'sent', dateAt('2026-11-05'))
    expect(application.appliedAt).toBe('2026-11-05')
    expect(application.lastContactAt).toBe('2026-11-05')
    expect(application.history.map((change) => change.status)).toEqual(['to_send', 'sent'])
  })

  it('keeps the sending date typed at creation', () => {
    const application = makeApplication({ status: 'sent', appliedAt: '2026-10-20' })
    expect(application.appliedAt).toBe('2026-10-20')
    expect(application.lastContactAt).toBe('2026-10-20')
  })
})

describe('follow-ups', () => {
  it('flags a follow-up after the threshold', () => {
    const application = makeApplication({ status: 'sent', appliedAt: '2026-11-01' })
    expect(followUpInfo(application, 10, dateAt('2026-11-08'))).toEqual({ days: 7, due: false })
    expect(followUpInfo(application, 10, dateAt('2026-11-12'))).toEqual({ days: 11, due: true })
  })

  it('resets the counter after a follow-up', () => {
    const application = markFollowedUp(
      makeApplication({ status: 'sent', appliedAt: '2026-11-01' }),
      dateAt('2026-11-12'),
    )
    expect(application.status).toBe('follow_up')
    expect(followUpInfo(application, 10, dateAt('2026-11-13'))?.days).toBe(1)
  })

  it('suggests nothing when not waiting for an answer', () => {
    expect(followUpInfo(makeApplication({ status: 'interview', appliedAt: '2026-01-01' }), 10)).toBeNull()
  })
})

describe('stats', () => {
  it('computes rates and response delay', () => {
    const interviewed = withStatus(
      makeApplication({ status: 'sent', appliedAt: '2026-11-01', source: 'LinkedIn' }),
      'interview',
      dateAt('2026-11-07'),
    )
    const rejected = withStatus(
      makeApplication({ status: 'sent', appliedAt: '2026-11-01', source: 'LinkedIn' }),
      'rejected',
      dateAt('2026-11-11'),
    )
    const waiting = makeApplication({ status: 'sent', appliedAt: '2026-11-02', source: 'Indeed' })
    const notSent = makeApplication({ status: 'to_send' })
    const stats = computeStats([interviewed, rejected, waiting, notSent], dateAt('2026-11-20'))
    expect(stats.sent).toBe(3)
    expect(stats.responded).toBe(2)
    expect(stats.responseRate).toBeCloseTo(2 / 3)
    expect(stats.interviews).toBe(1)
    expect(stats.averageResponseDays).toBe(8)
    expect(stats.bySource[0]).toMatchObject({ source: 'LinkedIn', sent: 2, responded: 2 })
  })
})

describe('import / export', () => {
  const applications = [makeApplication({ notes: 'Ligne 1\nLigne "2"; ok', status: 'sent', appliedAt: '2026-11-03' })]

  it('round-trips JSON', () => {
    expect(fromJSON(toJSON(applications))).toEqual(applications)
  })

  it('round-trips CSV (quotes, semicolons, line breaks)', () => {
    const imported = fromCSV(toCSV(applications))
    expect(imported[0]).toMatchObject({
      company: 'Acme',
      notes: applications[0].notes,
      status: 'sent',
      appliedAt: '2026-11-03',
    })
  })

  it('reads a comma-separated CSV', () => {
    expect(parseCSV('a,b\n"x, y",z')).toEqual([
      ['a', 'b'],
      ['x, y', 'z'],
    ])
    expect(fromCSV('company,position,status\nFoo,Bar,Entretien')[0]).toMatchObject({
      company: 'Foo',
      status: 'interview',
    })
  })
})

describe('security', () => {
  it('neutralizes spreadsheet formulas in CSV exports', () => {
    const csv = toCSV([makeApplication({ company: '=HYPERLINK("http://evil")', position: '+cmd' })])
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`)
    expect(csv).toContain("'+cmd")
  })

  it('keeps only http(s) links', () => {
    expect(safeUrl('https://example.com/job')).toBe('https://example.com/job')
    expect(safeUrl('javascript:alert(1)')).toBe('')
    expect(safeUrl('data:text/html,<script>')).toBe('')
    expect(fromJSON(JSON.stringify([{ company: 'A', position: 'B', url: 'javascript:alert(1)' }]))[0].url).toBe('')
  })
})

describe('incoming offer from the extension', () => {
  it('reads the offer and validates contract and status', () => {
    const incoming = parseIncomingOffer(
      '?add=1&company=Acme&position=Dev&contract=Hacker&status=sent&save=1&url=javascript:x',
    )
    expect(incoming?.draft).toMatchObject({ company: 'Acme', position: 'Dev', contract: 'CDI', status: 'sent' })
    expect(incoming?.save).toBe(true)
    expect(createApplication(incoming!.draft).url).toBe('')
  })

  it('ignores URLs without an offer and spots duplicates', () => {
    expect(parseIncomingOffer('?demo')).toBeNull()
    const tracked = makeApplication({ company: 'Acme', position: 'Dev' })
    expect(findDuplicate([tracked], { ...emptyDraft(), company: ' acme ', position: 'DEV' })).toBe(tracked)
  })
})
