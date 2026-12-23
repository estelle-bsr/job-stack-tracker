import { createApplication, emptyDraft, withStatus } from './applications'
import { today } from './dates'
import type { Application, ApplicationDraft, Status } from './types'

/** Days before creation used for demo applications that were never sent. */
const UNSENT_CREATED_DAYS_AGO = 2

type DemoSeed = [
  company: string,
  position: string,
  contract: ApplicationDraft['contract'],
  source: string,
  sentDaysAgo: number | null,
  statusPath: [status: Status, daysAgo: number][],
]

const DEMO_SEEDS: DemoSeed[] = [
  ['Doctolib', 'Développeur·se Front React', 'CDI', 'Welcome to the Jungle', 21, [['interview', 12]]],
  ['Qonto', 'Software Engineer Fullstack', 'CDI', 'LinkedIn', 18, []],
  ['BlaBlaCar', 'Alternance Dev Web', 'Alternance', 'Indeed', 30, [['rejected', 20]]],
  ['Alan', 'Stage Développeur·se TypeScript', 'Stage', 'Cooptation', 25, [['interview', 18], ['offer', 5]]],
  ['Back Market', 'Développeur·se Node.js', 'CDI', 'LinkedIn', 14, [['follow_up', 3]]],
  ['Swile', 'Front-end Engineer', 'CDI', 'Site entreprise', 6, []],
  ['Ledger', 'Alternance DevOps', 'Alternance', 'France Travail', 40, [['rejected', 25]]],
  ['Mirakl', 'Développeur·se Java/Spring', 'CDI', 'Indeed', 12, []],
  ['Contentsquare', 'Stage Data Engineer', 'Stage', 'Welcome to the Jungle', 9, [['interview', 2]]],
  ['Pennylane', 'Développeur·se Ruby on Rails', 'CDI', 'LinkedIn', null, []],
  ['Lydia', 'Mobile Developer React Native', 'CDI', 'Site entreprise', null, []],
]

/**
 * Returns the date `days` days before now.
 * @param days - Number of days to go back.
 * @returns The past date.
 */
function daysAgo(days: number): Date {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date
}

/**
 * Builds the sample applications loaded by `/?demo`.
 * @returns Applications with realistic dates and status histories.
 */
export function demoApplications(): Application[] {
  return DEMO_SEEDS.map(([company, position, contract, source, sentDaysAgo, statusPath]) => {
    const draft: ApplicationDraft = {
      ...emptyDraft(),
      company,
      position,
      contract,
      source,
      location: 'Paris',
      url: '',
      notes: 'Exemple de démonstration',
      status: sentDaysAgo === null ? 'to_send' : 'sent',
      appliedAt: sentDaysAgo === null ? null : today(daysAgo(sentDaysAgo)),
    }
    let application = createApplication(draft, daysAgo(sentDaysAgo ?? UNSENT_CREATED_DAYS_AGO))
    for (const [status, changedDaysAgo] of statusPath) application = withStatus(application, status, daysAgo(changedDaysAgo))
    return application
  })
}
