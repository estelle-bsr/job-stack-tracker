import { useEffect, useRef, useState, type FormEvent } from 'react'
import { fillFromDescription } from '../lib/offer'
import {
  CONTRACTS,
  OFFER_FIELDS,
  SOURCES,
  STATUSES,
  type ApplicationDraft,
  type Contract,
  type Status,
} from '../lib/types'

interface Props {
  initial: ApplicationDraft
  editing: boolean
  onSubmit: (draft: ApplicationDraft) => void
  onDelete?: () => void
  onClose: () => void
}

/**
 * Modal form to create or edit an application.
 * @param props - Initial value, mode and actions.
 * @returns The dialog.
 */
export function ApplicationForm({ initial, editing, onSubmit, onDelete, onClose }: Props) {
  const [draft, setDraft] = useState(initial)
  const [fillInfo, setFillInfo] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  /**
   * Updates one field of the form.
   * @param field - Field name.
   * @param value - New value.
   */
  const setField = <Field extends keyof ApplicationDraft>(field: Field, value: ApplicationDraft[Field]) => {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  /** Fills empty offer details from the job ad and says which ones were found. */
  const fillFromAd = () => {
    const { draft: completed, filled } = fillFromDescription(draft)
    setDraft(completed)
    const names = filled.map((field) =>
      (OFFER_FIELDS.find(([offerField]) => offerField === field)?.[1] ?? field).toLowerCase(),
    )
    setFillInfo(
      names.length
        ? `Repris de l'annonce : ${names.join(', ')}. Vérifie-les.`
        : "Rien de plus trouvé dans l'annonce (les champs déjà remplis ne sont jamais remplacés).",
    )
  }

  /**
   * Sends the trimmed form value.
   * @param event - Form submission.
   */
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit({ ...draft, company: draft.company.trim(), position: draft.position.trim(), url: draft.url.trim() })
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      onClose={onClose}
      onClick={(event) => event.target === dialogRef.current && onClose()}
    >
      <form onSubmit={submit}>
        <header className="modal-head">
          <h2>{editing ? 'Modifier la candidature' : 'Nouvelle candidature'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </header>

        <div className="grid2">
          <label>
            Entreprise *
            <input
              required
              autoFocus
              value={draft.company}
              onChange={(event) => setField('company', event.target.value)}
            />
          </label>
          <label>
            Poste *
            <input required value={draft.position} onChange={(event) => setField('position', event.target.value)} />
          </label>
          <label>
            Contrat
            <select value={draft.contract} onChange={(event) => setField('contract', event.target.value as Contract)}>
              {CONTRACTS.map((contract) => (
                <option key={contract}>{contract}</option>
              ))}
            </select>
          </label>
          <label>
            Statut
            <select value={draft.status} onChange={(event) => setField('status', event.target.value as Status)}>
              {STATUSES.map((status) => (
                <option key={status.id} value={status.id}>
                  {status.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Source
            <input list="sources" value={draft.source} onChange={(event) => setField('source', event.target.value)} />
            <datalist id="sources">
              {SOURCES.map((source) => (
                <option key={source} value={source} />
              ))}
            </datalist>
          </label>
          <label>
            Lieu
            <input
              value={draft.location}
              placeholder="Paris, remote…"
              onChange={(event) => setField('location', event.target.value)}
            />
          </label>
          <label className="span2">
            Lien de l'offre
            <input
              type="url"
              value={draft.url}
              placeholder="https://…"
              onChange={(event) => setField('url', event.target.value)}
            />
          </label>
          <label>
            Date d'envoi
            <input
              type="date"
              value={draft.appliedAt ?? ''}
              onChange={(event) => setField('appliedAt', event.target.value || null)}
            />
          </label>
          <label className="span2">
            Description de l'offre
            <textarea
              rows={4}
              value={draft.description}
              placeholder="Colle ici le texte de l'annonce (utile pour l'assistant lettre de motivation)"
              onChange={(event) => setField('description', event.target.value)}
            />
          </label>
          <fieldset className="span2 offer-details">
            <legend>
              Détails de l'offre{' '}
              <span className="muted-small">— recopiés de l'annonce, pour la carte et le comparateur</span>
            </legend>
            <div className="offer-fill">
              <button type="button" className="btn tiny" disabled={!draft.description.trim()} onClick={fillFromAd}>
                Compléter depuis l'annonce
              </button>
              {fillInfo && <span className="hint">{fillInfo}</span>}
            </div>
            <div className="grid2">
              <label className="span2">
                Adresse du lieu de travail
                <input
                  value={draft.address}
                  placeholder="12 rue de la Paix, 75002 Paris (si l'annonce l'indique)"
                  onChange={(event) => setField('address', event.target.value)}
                />
              </label>
              <label>
                Salaire
                <input
                  value={draft.salary}
                  placeholder="ex. 38–42 k€ brut / an"
                  onChange={(event) => setField('salary', event.target.value)}
                />
              </label>
              <label>
                Télétravail
                <input
                  value={draft.remote}
                  placeholder="ex. 2 jours par semaine"
                  onChange={(event) => setField('remote', event.target.value)}
                />
              </label>
              <label>
                Durée du contrat
                <input
                  value={draft.duration}
                  placeholder="ex. 6 mois (stage, CDD…)"
                  onChange={(event) => setField('duration', event.target.value)}
                />
              </label>
              <label>
                Début
                <input
                  value={draft.startDate}
                  placeholder="ex. dès que possible, mars 2027"
                  onChange={(event) => setField('startDate', event.target.value)}
                />
              </label>
              <label className="span2">
                Avantages <span className="muted-small">(un par ligne)</span>
                <textarea
                  rows={3}
                  value={draft.benefits}
                  placeholder={'Tickets restaurant\nMutuelle\nRemboursement transport'}
                  onChange={(event) => setField('benefits', event.target.value)}
                />
              </label>
            </div>
          </fieldset>
          <label className="span2">
            Notes
            <textarea
              rows={4}
              value={draft.notes}
              placeholder="Contact RH, stack, salaire, questions posées…"
              onChange={(event) => setField('notes', event.target.value)}
            />
          </label>
        </div>

        <footer className="modal-foot">
          {onDelete && (
            <button type="button" className="btn danger" onClick={onDelete}>
              Supprimer
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="btn primary">
            {editing ? 'Enregistrer' : 'Ajouter'}
          </button>
        </footer>
      </form>
    </dialog>
  )
}
