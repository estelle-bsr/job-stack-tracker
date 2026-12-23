import { today } from './dates'
import {
  CONTRACTS,
  STATUSES,
  WAITING_STATUSES,
  type Application,
  type ApplicationDraft,
  type Contract,
  type Geo,
  type Status,
  type StatusChange,
} from './types'

const DEFAULT_CONTRACT: Contract = 'CDI'
const DEFAULT_SOURCE = 'LinkedIn'
const IMPORTED_SOURCE_FALLBACK = 'Autre'
const ISO_DATE_PREFIX = /^\d{4}-\d{2}-\d{2}/

/**
 * Creates an empty form value.
 * @returns A draft with default contract, source and status.
 */
export function emptyDraft(): ApplicationDraft {
  return {
    company: '',
    position: '',
    url: '',
    location: '',
    contract: DEFAULT_CONTRACT,
    source: DEFAULT_SOURCE,
    status: 'to_send',
    notes: '',
    description: '',
    appliedAt: null,
    address: '',
    salary: '',
    duration: '',
    startDate: '',
    remote: '',
    benefits: '',
  }
}

/**
 * Keeps only http(s) links, so a crafted import cannot inject a `javascript:` URL.
 * @param value - Link typed by the user, imported or sent by the extension.
 * @returns The trimmed link, or an empty string if it is not a web address.
 */
export function safeUrl(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  try {
    const { protocol } = new URL(trimmed)
    return protocol === 'http:' || protocol === 'https:' ? trimmed : ''
  } catch {
    return ''
  }
}

/**
 * Copies the editable fields of a draft (drops any extra property).
 * @param draft - Form value.
 * @returns A clean draft.
 */
function pickDraftFields(draft: ApplicationDraft): ApplicationDraft {
  return {
    company: draft.company,
    position: draft.position,
    url: safeUrl(draft.url),
    location: draft.location,
    contract: draft.contract,
    source: draft.source,
    status: draft.status,
    notes: draft.notes,
    description: draft.description,
    appliedAt: draft.appliedAt,
    address: draft.address,
    salary: draft.salary,
    duration: draft.duration,
    startDate: draft.startDate,
    remote: draft.remote,
    benefits: draft.benefits,
  }
}

/**
 * Creates a new application from a form value.
 * @param draft - Form value.
 * @param now - Creation date (defaults to now).
 * @returns The application, with its first status in the history.
 */
export function createApplication(draft: ApplicationDraft, now = new Date()): Application {
  const timestamp = now.toISOString()
  const application: Application = {
    ...pickDraftFields(draft),
    id: crypto.randomUUID(),
    appliedAt: draft.appliedAt || null,
    coverLetter: '',
    tailoredCv: '',
    geo: null,
    lastContactAt: null,
    history: [],
    createdAt: timestamp,
    updatedAt: timestamp,
  }
  return withStatus({ ...application, status: 'to_send' }, draft.status, now)
}

/**
 * Applies a form value to an existing application.
 * @param application - Current application.
 * @param draft - Edited form value.
 * @param now - Modification date (defaults to now).
 * @returns The updated application.
 */
export function updateApplication(application: Application, draft: ApplicationDraft, now = new Date()): Application {
  const updated: Application = {
    ...application,
    ...pickDraftFields(draft),
    appliedAt: draft.appliedAt || null,
    status: application.status,
  }
  // A sending date corrected by hand: the last contact cannot be earlier.
  if (updated.appliedAt && (!updated.lastContactAt || updated.lastContactAt < updated.appliedAt)) {
    updated.lastContactAt = updated.appliedAt
  }
  return withStatus({ ...updated, updatedAt: now.toISOString() }, draft.status, now)
}

/**
 * Stores the map position of an application.
 * @param application - The application.
 * @param geo - Position, or null to clear it.
 * @returns The updated application.
 */
export function setGeo(application: Application, geo: Geo | null): Application {
  return { ...application, geo }
}

/**
 * Stores the job ad text of an application.
 * @param application - The application.
 * @param text - Job ad text.
 * @param now - Modification date (defaults to now).
 * @returns The updated application.
 */
export function setDescription(application: Application, text: string, now = new Date()): Application {
  return { ...application, description: text, updatedAt: now.toISOString() }
}

/**
 * Stores a document produced by the AI assistant.
 * @param application - The application.
 * @param kind - 'letter' for the cover letter, 'cv' for the tailored CV.
 * @param text - Document content.
 * @param now - Modification date (defaults to now).
 * @returns The updated application.
 */
export function setDocument(
  application: Application,
  kind: 'letter' | 'cv',
  text: string,
  now = new Date(),
): Application {
  return { ...application, [kind === 'cv' ? 'tailoredCv' : 'coverLetter']: text, updatedAt: now.toISOString() }
}

/**
 * Changes the status and keeps the history and contact dates consistent:
 * moving to "sent" fills the sending date if missing, and moving to a waiting status updates the last contact.
 * @param application - The application.
 * @param status - New status.
 * @param now - Date of the change (defaults to now).
 * @returns The updated application, or the same object if nothing changed.
 */
export function withStatus(application: Application, status: Status, now = new Date()): Application {
  const isNewApplication = application.history.length === 0
  if (application.status === status && !isNewApplication) return application
  const day = today(now)
  const updated: Application = {
    ...application,
    status,
    history: [...application.history, { status, at: now.toISOString() }],
    updatedAt: now.toISOString(),
  }
  if (status === 'sent' && !updated.appliedAt) updated.appliedAt = day
  if (WAITING_STATUSES.includes(status)) {
    updated.lastContactAt = status === 'sent' && updated.appliedAt && isNewApplication ? updated.appliedAt : day
  }
  return updated
}

/**
 * Records a follow-up: status "Relance" and waiting counter reset to zero.
 * @param application - The application.
 * @param now - Date of the follow-up (defaults to now).
 * @returns The updated application.
 */
export function markFollowedUp(application: Application, now = new Date()): Application {
  const moved = withStatus(application, 'follow_up', now)
  return { ...moved, lastContactAt: today(now), updatedAt: now.toISOString() }
}

/**
 * @param value - Any value.
 * @returns True if it is a known status id.
 */
const isStatus = (value: unknown): value is Status => STATUSES.some((entry) => entry.id === value)

/**
 * @param value - Any value.
 * @returns True if it is a known contract type.
 */
const isContract = (value: unknown): value is Contract => CONTRACTS.includes(value as Contract)

/**
 * @param value - Any value.
 * @returns True if it has the shape of a saved map position.
 */
function isGeo(value: unknown): value is Geo {
  const geo = value as Geo | null
  return !!geo && typeof geo.lat === 'number' && typeof geo.lon === 'number' && typeof geo.query === 'string'
}

/**
 * @param value - Any value.
 * @returns True if it is a valid status history entry.
 */
function isStatusChange(value: unknown): value is StatusChange {
  const change = value as StatusChange | null
  return !!change && isStatus(change.status) && typeof change.at === 'string'
}

/**
 * Converts an imported value to a trimmed string.
 * @param value - Any value.
 * @returns The text, or an empty string for null / undefined.
 */
function toText(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  return value === null || value === undefined ? '' : String(value)
}

/**
 * Reads an imported date.
 * @param value - Any value.
 * @returns YYYY-MM-DD, or null if the value does not start with a date.
 */
function toDateOrNull(value: unknown): string | null {
  const text = toText(value)
  return ISO_DATE_PREFIX.test(text) ? text.slice(0, 10) : null
}

/**
 * Turns an imported object (JSON, CSV, older versions) into a valid application.
 * @param raw - Imported object.
 * @param now - Date used for missing timestamps (defaults to now).
 * @returns The application, or null when it has neither company nor position.
 */
export function normalizeApplication(raw: Record<string, unknown>, now = new Date()): Application | null {
  const company = toText(raw.company)
  const position = toText(raw.position)
  if (!company && !position) return null
  const status = isStatus(raw.status)
    ? raw.status
    : (STATUSES.find((entry) => entry.label.toLowerCase() === toText(raw.status).toLowerCase())?.id ?? 'to_send')
  const timestamp = now.toISOString()
  const history = Array.isArray(raw.history) ? raw.history.filter(isStatusChange) : []
  return {
    id: toText(raw.id) || crypto.randomUUID(),
    company,
    position,
    url: safeUrl(toText(raw.url)),
    location: toText(raw.location),
    contract: isContract(raw.contract) ? raw.contract : DEFAULT_CONTRACT,
    source: toText(raw.source) || IMPORTED_SOURCE_FALLBACK,
    status,
    notes: toText(raw.notes),
    description: typeof raw.description === 'string' ? raw.description : '',
    coverLetter: typeof raw.coverLetter === 'string' ? raw.coverLetter : '',
    tailoredCv: typeof raw.tailoredCv === 'string' ? raw.tailoredCv : '',
    address: toText(raw.address),
    salary: toText(raw.salary),
    duration: toText(raw.duration),
    startDate: toText(raw.startDate),
    remote: toText(raw.remote),
    benefits: typeof raw.benefits === 'string' ? raw.benefits.trim() : '',
    geo: isGeo(raw.geo) ? raw.geo : null,
    appliedAt: toDateOrNull(raw.appliedAt),
    lastContactAt: toDateOrNull(raw.lastContactAt) ?? toDateOrNull(raw.appliedAt),
    history: history.length ? history : [{ status, at: toText(raw.createdAt) || timestamp }],
    createdAt: toText(raw.createdAt) || timestamp,
    updatedAt: toText(raw.updatedAt) || timestamp,
  }
}
