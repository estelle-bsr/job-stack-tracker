import { useState, type ReactNode } from 'react'
import { formatMinutes, MAX_WALKING_MINUTES_SHOWN, PRECISION_LABEL, transitLink } from '../lib/geo'
import { statusColorStyle, statusLabel, type Application, type Geo, type Status } from '../lib/types'
import { useTravel } from '../lib/useTravel'

interface Props {
  apps: Application[]
  /** Saves the computed position of an offer. */
  onGeo: (id: string, geo: Geo | null) => void
  onEdit: (application: Application) => void
}

const MAX_COMPARED = 4
const DEFAULT_COMPARED = 3
/** Ongoing statuses, most advanced first: the default selection favors them. */
const ONGOING_BY_PROGRESS: readonly Status[] = ['offer', 'interview', 'follow_up', 'sent', 'to_send']

const notSpecified = <span className="muted-small">non précisé</span>

/**
 * @param text - Offer detail.
 * @returns The text, or "non précisé" when empty.
 */
const valueOrNotSpecified = (text: string): ReactNode => (text.trim() ? text : notSpecified)

/**
 * Side-by-side comparison of up to four offers.
 * @param props - Applications and actions.
 * @returns The selection list and the comparison table.
 */
export function CompareView({ apps, onGeo, onEdit }: Props) {
  const { home, travels } = useTravel(apps, onGeo)
  const [picked, setPicked] = useState<string[]>(() =>
    [...apps]
      .filter((application) => ONGOING_BY_PROGRESS.includes(application.status))
      .sort((first, second) => ONGOING_BY_PROGRESS.indexOf(first.status) - ONGOING_BY_PROGRESS.indexOf(second.status))
      .slice(0, DEFAULT_COMPARED)
      .map((application) => application.id),
  )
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

  // Shortest car trip, highlighted in the table.
  const carTimes = chosen
    .map((application) => travels[application.id]?.car?.minutes)
    .filter((minutes): minutes is number => minutes !== undefined)
  const bestCarMinutes = carTimes.length > 1 ? Math.min(...carTimes) : null

  const rows: [string, (application: Application) => ReactNode][] = [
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
    [
      'Lieu',
      (application) =>
        application.address || application.location ? (
          <>
            {application.address || application.location}
            {application.geo && <span className="muted-small"> ({PRECISION_LABEL[application.geo.precision]})</span>}
          </>
        ) : (
          notSpecified
        ),
    ],
    [
      'Trajet',
      (application) => {
        if (!home.geo) return <span className="muted-small">indique ton adresse dans l'onglet Carte</span>
        if (!application.geo)
          return application.address || application.location ? notSpecified : <span className="muted-small">—</span>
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
              <a href={transitLink(home.geo, application.geo)} target="_blank" rel="noreferrer">
                🚆 transports ↗
              </a>
            </div>
            {application.geo.precision === 'city' && <div className="muted-small">depuis le centre de la ville</div>}
          </>
        )
      },
    ],
    [
      'Avantages',
      (application) =>
        application.benefits.trim() ? (
          <ul className="benefits">
            {application.benefits
              .split('\n')
              .filter((benefit) => benefit.trim())
              .map((benefit, index) => (
                <li key={index}>{benefit}</li>
              ))}
          </ul>
        ) : (
          notSpecified
        ),
    ],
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
      (application) =>
        application.notes.trim() ? (
          <span className="pre">{application.notes}</span>
        ) : (
          <span className="muted-small">—</span>
        ),
    ],
  ]

  return (
    <div className="compare">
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
                onChange={() => toggle(application.id)}
              />
              <span className="dot" style={statusColorStyle(application.status)} />
              {application.company} — {application.position}
            </label>
          ))}
        </div>
      </section>

      {chosen.length === 0 ? (
        <p className="placeholder">Coche des offres ci-dessus pour les comparer.</p>
      ) : (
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
            Les détails viennent de l'annonce (extension ou « Compléter depuis l'annonce » dans la fiche) : « non
            précisé » signifie que l'annonce ne le dit pas. Rien n'est deviné.
          </p>
        </div>
      )}
    </div>
  )
}
