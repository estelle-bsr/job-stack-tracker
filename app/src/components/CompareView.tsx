import { useState, type ReactNode } from 'react'
import { formatMinutes, MAX_WALKING_MINUTES_SHOWN, PRECISION_LABEL, transitLink } from '../lib/geo'
import { statusColorStyle, statusLabel, type Application, type Geo, type Status } from '../lib/types'
import { useTravel, type TravelInfo } from '../lib/useTravel'

interface Props {
  apps: Application[]
  /** Saves the computed position of an offer. */
  onGeo: (id: string, geo: Geo | null) => void
  onEdit: (application: Application) => void
}

/** What the "Trajet" row needs besides the offer. */
interface TravelContext {
  start: Geo | null
  travels: Record<string, TravelInfo>
  /** Shortest car trip among the compared offers, highlighted (null: nothing to compare). */
  bestCarMinutes: number | null
}

type Row = [label: string, renderCell: (application: Application) => ReactNode]

const MAX_COMPARED = 4
const DEFAULT_COMPARED = 3
/** Ongoing statuses, most advanced first: the default selection favors them. */
const ONGOING_BY_PROGRESS: readonly Status[] = ['offer', 'interview', 'follow_up', 'sent', 'to_send']

const notSpecified = <span className="muted-small">non précisé</span>
const nothing = <span className="muted-small">—</span>

/**
 * @param text - Offer detail.
 * @returns The text, or "non précisé" when empty.
 */
const valueOrNotSpecified = (text: string): ReactNode => (text.trim() ? text : notSpecified)

/**
 * Picks the offers compared by default: the most advanced ongoing ones.
 * @param apps - All applications.
 * @returns Up to three application ids.
 */
function defaultSelection(apps: Application[]): string[] {
  return [...apps]
    .filter((application) => ONGOING_BY_PROGRESS.includes(application.status))
    .sort((first, second) => ONGOING_BY_PROGRESS.indexOf(first.status) - ONGOING_BY_PROGRESS.indexOf(second.status))
    .slice(0, DEFAULT_COMPARED)
    .map((application) => application.id)
}

/**
 * @param application - Offer.
 * @returns Its address or city, with the precision of its position on the map.
 */
function locationCell(application: Application): ReactNode {
  const place = application.address || application.location
  if (!place) return notSpecified
  return (
    <>
      {place}
      {application.geo && <span className="muted-small"> ({PRECISION_LABEL[application.geo.precision]})</span>}
    </>
  )
}

/**
 * Car and walking times, and a public transport link.
 * @param props - The offer and the routes.
 * @param props.application - Offer.
 * @param props.context - Starting point, routes and shortest car trip.
 * @returns The cell content.
 */
function TravelCell({ application, context }: { application: Application; context: TravelContext }) {
  const { start, travels, bestCarMinutes } = context
  if (!start) return <span className="muted-small">indiquez votre adresse dans l'onglet Carte</span>
  if (!application.geo) return application.address || application.location ? notSpecified : nothing
  const travelInfo = travels[application.id]
  return (
    <>
      {travelInfo?.car ? (
        <span className={travelInfo.car.minutes === bestCarMinutes ? 'best' : ''}>
          🚗 {formatMinutes(travelInfo.car.minutes)} · {travelInfo.car.km} km
        </span>
      ) : travelInfo?.error ? (
        <span className="muted-small">indisponible</span>
      ) : (
        '…'
      )}
      {travelInfo?.pedestrian && travelInfo.pedestrian.minutes <= MAX_WALKING_MINUTES_SHOWN && (
        <div>🚶 {formatMinutes(travelInfo.pedestrian.minutes)}</div>
      )}
      <div>
        <a href={transitLink(start, application.geo)} target="_blank" rel="noreferrer">
          🚆 transports ↗
        </a>
      </div>
      {application.geo.precision === 'city' && <div className="muted-small">depuis le centre de la ville</div>}
    </>
  )
}

/**
 * @param application - Offer.
 * @returns Its benefits as a list, one per line of the field.
 */
function benefitsCell(application: Application): ReactNode {
  const benefits = application.benefits.split('\n').filter((benefit) => benefit.trim())
  if (!benefits.length) return notSpecified
  return (
    <ul className="benefits">
      {benefits.map((benefit, index) => (
        <li key={index}>{benefit}</li>
      ))}
    </ul>
  )
}

/**
 * Lists the compared details, in display order.
 * @param context - What the "Trajet" row needs.
 * @returns One label and cell renderer per row.
 */
function compareRows(context: TravelContext): Row[] {
  return [
    [
      'Statut',
      (application) => (
        <span className="tag status-tag" style={statusColorStyle(application.status)}>
          {statusLabel(application.status)}
        </span>
      ),
    ],
    ['Contrat', (application) => application.contract],
    ['Durée', (application) => valueOrNotSpecified(application.duration)],
    ['Début', (application) => valueOrNotSpecified(application.startDate)],
    ['Salaire', (application) => valueOrNotSpecified(application.salary)],
    ['Télétravail', (application) => valueOrNotSpecified(application.remote)],
    ['Lieu', locationCell],
    ['Trajet', (application) => <TravelCell application={application} context={context} />],
    ['Avantages', benefitsCell],
    [
      'Source',
      (application) =>
        application.url ? (
          <a href={application.url} target="_blank" rel="noreferrer">
            {application.source} ↗
          </a>
        ) : (
          application.source
        ),
    ],
    [
      'Mes notes',
      (application) => (application.notes.trim() ? <span className="pre">{application.notes}</span> : nothing),
    ],
  ]
}

/**
 * Checkboxes to choose the compared offers.
 * @param props - All offers, the chosen ids and the toggle action.
 * @param props.apps - All applications.
 * @param props.picked - Chosen ids.
 * @param props.onToggle - Adds or removes an offer.
 * @returns The selection panel.
 */
function PickList({
  apps,
  picked,
  onToggle,
}: {
  apps: Application[]
  picked: string[]
  onToggle: (id: string) => void
}) {
  return (
    <section className="panel">
      <h3>
        Offres à comparer <span className="muted-small">(jusqu'à {MAX_COMPARED})</span>
      </h3>
      <div className="compare-pick">
        {apps.map((application) => (
          <label key={application.id} className={`pick ${picked.includes(application.id) ? 'on' : ''}`}>
            <input
              type="checkbox"
              checked={picked.includes(application.id)}
              disabled={!picked.includes(application.id) && picked.length >= MAX_COMPARED}
              onChange={() => onToggle(application.id)}
            />
            <span className="dot" style={statusColorStyle(application.status)} />
            {application.company} — {application.position}
          </label>
        ))}
      </div>
    </section>
  )
}

/**
 * The comparison table: one column per chosen offer.
 * @param props - Chosen offers, rows and edit action.
 * @param props.chosen - Compared offers.
 * @param props.rows - Details to compare.
 * @param props.onEdit - Opens an offer's form.
 * @returns The table and its explanation.
 */
function CompareTable({ chosen, rows, onEdit }: { chosen: Application[]; rows: Row[]; onEdit: Props['onEdit'] }) {
  return (
    <div className="panel compare-scroll">
      <table className="compare-table">
        <thead>
          <tr>
            <th />
            {chosen.map((application) => (
              <th key={application.id}>
                <strong>{application.company}</strong>
                <div className="muted-small">{application.position}</div>
                <button className="btn tiny" onClick={() => onEdit(application)}>
                  Compléter la fiche
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, renderCell]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {chosen.map((application) => (
                <td key={application.id}>{renderCell(application)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted-small">
        Les détails viennent de l'annonce (extension ou « Compléter depuis l'annonce » dans la fiche) : « non précisé »
        signifie que l'annonce ne le dit pas. Rien n'est deviné.
      </p>
    </div>
  )
}

/**
 * Side-by-side comparison of up to four offers.
 * @param props - Applications and actions.
 * @returns The selection list and the comparison table.
 */
export function CompareView({ apps, onGeo, onEdit }: Props) {
  const { home, travels } = useTravel(apps, onGeo)
  const [picked, setPicked] = useState<string[]>(() => defaultSelection(apps))
  const chosen = picked
    .map((id) => apps.find((application) => application.id === id))
    .filter((application): application is Application => application !== undefined)

  /**
   * Adds or removes an offer from the comparison.
   * @param id - Application id.
   */
  const toggle = (id: string) => {
    setPicked((current) => {
      if (current.includes(id)) return current.filter((pickedId) => pickedId !== id)
      return current.length >= MAX_COMPARED ? current : [...current, id]
    })
  }

  const carTimes = chosen
    .map((application) => travels[application.id]?.car?.minutes)
    .filter((minutes): minutes is number => minutes !== undefined)
  const bestCarMinutes = carTimes.length > 1 ? Math.min(...carTimes) : null

  return (
    <div className="compare">
      <PickList apps={apps} picked={picked} onToggle={toggle} />
      {chosen.length === 0 ? (
        <p className="placeholder">Cochez des offres ci-dessus pour les comparer.</p>
      ) : (
        <CompareTable
          chosen={chosen}
          rows={compareRows({ start: home.geo, travels, bestCarMinutes })}
          onEdit={onEdit}
        />
      )}
    </div>
  )
}
