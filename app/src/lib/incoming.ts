import { emptyDraft } from './applications'
import { today } from './dates'
import { fillFromDescription } from './offer'
import { CONTRACTS, STATUSES, type Application, type ApplicationDraft, type Contract, type Status } from './types'

/** Text fields the browser extension can send in the URL. */
const TEXT_FIELDS = [
  'company',
  'position',
  'url',
  'location',
  'description',
  'address',
  'salary',
  'duration',
  'startDate',
  'remote',
  'benefits',
] as const

export interface IncomingOffer {
  draft: ApplicationDraft
  /** True when the offer should be saved without opening the form. */
  save: boolean
}

/**
 * Reads an offer sent by the browser extension through the URL:
 * `/?add=1&company=Acme&position=Dev&url=https://…&source=LinkedIn&contract=CDI&status=sent`.
 * With `save=1` the offer is saved directly, otherwise the form opens prefilled.
 * @param search - The URL query string (`window.location.search`).
 * @returns The offer, or null if the URL holds none.
 */
export function parseIncomingOffer(search: string): IncomingOffer | null {
  const params = new URLSearchParams(search)
  if (!params.has('add')) return null
  const defaults = emptyDraft()
  const draft: ApplicationDraft = { ...defaults }
  for (const field of TEXT_FIELDS) draft[field] = params.get(field)?.trim() ?? ''
  draft.notes = params.get('notes') ?? ''
  draft.source = params.get('source')?.trim() || defaults.source
  const contract = params.get('contract') ?? ''
  const status = params.get('status') ?? ''
  draft.contract = CONTRACTS.includes(contract as Contract) ? (contract as Contract) : defaults.contract
  draft.status = STATUSES.some((entry) => entry.id === status) ? (status as Status) : defaults.status
  if (draft.status === 'sent' && !draft.appliedAt) draft.appliedAt = today()
  // Details the extension did not find separately are looked for in the job ad.
  const completed = fillFromDescription(draft).draft
  return { draft: completed, save: params.get('save') === '1' && !!completed.company && !!completed.position }
}

/**
 * @param first - Any text.
 * @param second - Any text.
 * @returns True if both are equal, ignoring case and surrounding spaces.
 */
const sameText = (first: string, second: string): boolean => first.trim().toLowerCase() === second.trim().toLowerCase()

/**
 * Finds an application already tracked for the same offer (same link, or same company and position).
 * @param applications - Tracked applications.
 * @param draft - Incoming offer.
 * @returns The existing application, if any.
 */
export function findDuplicate(applications: Application[], draft: ApplicationDraft): Application | undefined {
  return applications.find(
    (application) =>
      (draft.url && application.url === draft.url) ||
      (sameText(application.company, draft.company) && sameText(application.position, draft.position)),
  )
}
