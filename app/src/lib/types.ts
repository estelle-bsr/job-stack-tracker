import type { CSSProperties } from 'react'

/** Kanban columns, in display order. `color` identifies the status on cards, charts and map markers. */
export const STATUSES = [
  { id: 'to_send', label: 'À envoyer', color: '#94a3b8' },
  { id: 'sent', label: 'Envoyée', color: '#3b82f6' },
  { id: 'follow_up', label: 'Relance', color: '#f59e0b' },
  { id: 'interview', label: 'Entretien', color: '#8b5cf6' },
  { id: 'offer', label: 'Offre', color: '#10b981' },
  { id: 'rejected', label: 'Refusé', color: '#ef4444' },
] as const

export type Status = (typeof STATUSES)[number]['id']

/** Color used when a status id is unknown (e.g. data imported from an older version). */
const UNKNOWN_STATUS_COLOR = '#999999'

export const CONTRACTS = ['Stage', 'Alternance', 'CDI', 'CDD', 'Freelance'] as const
export type Contract = (typeof CONTRACTS)[number]

export const SOURCES = [
  'LinkedIn',
  'Welcome to the Jungle',
  'Indeed',
  'France Travail',
  'Site entreprise',
  'Cooptation',
  'Candidature spontanée',
  'Autre',
] as const

/** Statuses meaning the company answered. */
export const RESPONSE_STATUSES: readonly Status[] = ['interview', 'offer', 'rejected']
/** Statuses still waiting for an answer, so a follow-up can be due. */
export const WAITING_STATUSES: readonly Status[] = ['sent', 'follow_up']

export interface StatusChange {
  status: Status
  /** ISO date-time of the change. */
  at: string
}

export interface Application {
  id: string
  company: string
  position: string
  url: string
  location: string
  contract: Contract
  source: string
  status: Status
  notes: string
  /** Full job ad text, used by the AI assistant. */
  description: string
  /** Offer details, copied verbatim from the job ad (never guessed). */
  address: string
  salary: string
  duration: string
  startDate: string
  remote: string
  /** One benefit per line. */
  benefits: string
  /** Map position, computed from the address (or the city). */
  geo: Geo | null
  /** Last cover letter saved for this offer. */
  coverLetter: string
  /** Last CV tailored for this offer (Markdown). */
  tailoredCv: string
  /** Date the application was sent (YYYY-MM-DD). */
  appliedAt: string | null
  /** Last time the candidate reached out: sending or follow-up (YYYY-MM-DD). */
  lastContactAt: string | null
  history: StatusChange[]
  createdAt: string
  updatedAt: string
}

export type ApplicationDraft = Pick<
  Application,
  | 'company'
  | 'position'
  | 'url'
  | 'location'
  | 'contract'
  | 'source'
  | 'status'
  | 'notes'
  | 'description'
  | 'appliedAt'
  | OfferField
>

export interface Geo {
  /** Latitude in degrees (short name kept: it is part of saved data). */
  lat: number
  /** Longitude in degrees. */
  lon: number
  /** Address returned by the geocoding service. */
  label: string
  /** Exact address, street only, or city only. */
  precision: 'address' | 'street' | 'city'
  /** Geocoded text: when the address changes, the position is recomputed. */
  query: string
}

/** Offer details shown in the form and the comparison view: [field, label]. */
export const OFFER_FIELDS = [
  ['address', 'Adresse du lieu de travail'],
  ['salary', 'Salaire'],
  ['duration', 'Durée du contrat'],
  ['startDate', 'Début'],
  ['remote', 'Télétravail'],
  ['benefits', 'Avantages'],
] as const
export type OfferField = (typeof OFFER_FIELDS)[number][0]

/**
 * Returns the French label of a status.
 * @param status - Status id.
 * @returns The label, or the id itself if unknown.
 */
export const statusLabel = (status: Status): string => STATUSES.find((entry) => entry.id === status)?.label ?? status

/**
 * Returns the display color of a status.
 * @param status - Status id.
 * @returns A hex color.
 */
export const statusColor = (status: Status): string =>
  STATUSES.find((entry) => entry.id === status)?.color ?? UNKNOWN_STATUS_COLOR

/**
 * Inline style carrying the status color as the `--status-color` CSS variable (used by index.css).
 * @param status - Status id.
 * @returns React style object.
 */
export const statusColorStyle = (status: Status): CSSProperties =>
  ({ '--status-color': statusColor(status) }) as CSSProperties
