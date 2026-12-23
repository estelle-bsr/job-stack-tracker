import { useState, type FormEvent } from 'react'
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
import { Modal } from './Modal'

interface Props {
  initial: ApplicationDraft
  editing: boolean
  onSubmit: (draft: ApplicationDraft) => void
  onDelete?: () => void
  onClose: () => void
}

/** Text fields of the form (the others are menus or dates). */
type TextFieldName = {
  [Field in keyof ApplicationDraft]: ApplicationDraft[Field] extends string ? Field : never
}[keyof ApplicationDraft]

type SetField = <Field extends keyof ApplicationDraft>(field: Field, value: ApplicationDraft[Field]) => void

interface FieldsProps {
  draft: ApplicationDraft
  setField: SetField
}

interface TextFieldProps extends FieldsProps {
  field: TextFieldName
  label: string
  placeholder?: string
  wide?: boolean
  /** Number of lines; a multi-line field when set. */
  rows?: number
}

/**
 * One labelled text input or text area.
 * @param props - Field, label, value and options.
 * @returns The labelled field.
 */
function TextField({ draft, setField, field, label, placeholder, wide, rows }: TextFieldProps) {
  const common = {
    value: draft[field],
    placeholder,
    onChange: (event: { target: { value: string } }) => setField(field, event.target.value),
  }
  return (
    <label className={wide ? 'span2' : undefined}>
      {label}
      {rows ? <textarea rows={rows} {...common} /> : <input {...common} />}
    </label>
  )
}

/**
 * Contract and status menus.
 * @param props - Form value and setter.
 * @returns The two menus.
 */
function ContractAndStatus({ draft, setField }: FieldsProps) {
  return (
    <>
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
    </>
  )
}

/**
 * Company, position, contract, status, source and place.
 * @param props - Form value and setter.
 * @returns The fields.
 */
function MainFields(props: FieldsProps) {
  const { draft, setField } = props
  return (
    <>
      <label>
        Entreprise *
        <input required autoFocus value={draft.company} onChange={(event) => setField('company', event.target.value)} />
      </label>
      <label>
        Poste *
        <input required value={draft.position} onChange={(event) => setField('position', event.target.value)} />
      </label>
      <ContractAndStatus {...props} />
      <label>
        Source
        <input list="sources" value={draft.source} onChange={(event) => setField('source', event.target.value)} />
        <datalist id="sources">
          {SOURCES.map((source) => (
            <option key={source} value={source} />
          ))}
        </datalist>
      </label>
      <TextField {...props} field="location" label="Lieu" placeholder="Lyon, télétravail…" />
    </>
  )
}

/**
 * Link, date sent and job ad.
 * @param props - Form value and setter.
 * @returns The fields.
 */
function OfferFields(props: FieldsProps) {
  const { draft, setField } = props
  return (
    <>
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
      <TextField
        {...props}
        field="description"
        label="Description de l'offre"
        placeholder="Collez ici le texte de l'annonce (utile pour l'assistant lettre de motivation)"
        wide
        rows={4}
      />
    </>
  )
}

/**
 * Fills empty offer details from the job ad.
 * @param draft - Current form value.
 * @returns The completed value and a message naming the details found.
 */
function completeFromAd(draft: ApplicationDraft): { completed: ApplicationDraft; message: string } {
  const { draft: completed, filled } = fillFromDescription(draft)
  const names = filled.map((field) =>
    (OFFER_FIELDS.find(([offerField]) => offerField === field)?.[1] ?? field).toLowerCase(),
  )
  const message = names.length
    ? `Repris de l'annonce : ${names.join(', ')}. Vérifiez-les.`
    : "Rien de plus trouvé dans l'annonce (les champs déjà remplis ne sont jamais remplacés)."
  return { completed, message }
}

/**
 * Address, salary, remote work, duration, start and benefits.
 * @param props - Form value and setter.
 * @returns The fields.
 */
function OfferDetailFields(props: FieldsProps) {
  return (
    <div className="grid2">
      <TextField
        {...props}
        field="address"
        label="Adresse du lieu de travail"
        wide
        placeholder="20 place Bellecour, 69002 Lyon (si l'annonce l'indique)"
      />
      <TextField {...props} field="salary" label="Salaire" placeholder="ex. 38–42 k€ brut / an" />
      <TextField {...props} field="remote" label="Télétravail" placeholder="ex. 2 jours par semaine" />
      <TextField {...props} field="duration" label="Durée du contrat" placeholder="ex. 6 mois (stage, CDD…)" />
      <TextField {...props} field="startDate" label="Début" placeholder="ex. dès que possible, mars 2027" />
      <TextField
        {...props}
        field="benefits"
        label="Avantages (un par ligne)"
        wide
        rows={3}
        placeholder={'Tickets restaurant\nMutuelle\nRemboursement transport'}
      />
    </div>
  )
}

/**
 * Details copied from the job ad, used by the map and the comparison.
 * @param props - Form value, setter and the whole-value replacer.
 * @param props.replaceDraft - Replaces the whole form value.
 * @returns The fieldset.
 */
function OfferDetails({ replaceDraft, ...props }: FieldsProps & { replaceDraft: (draft: ApplicationDraft) => void }) {
  const [fillInfo, setFillInfo] = useState('')
  /** Fills empty details from the ad and says which ones were found. */
  const fillFromAd = () => {
    const { completed, message } = completeFromAd(props.draft)
    replaceDraft(completed)
    setFillInfo(message)
  }
  return (
    <fieldset className="span2 offer-details">
      <legend>
        Détails de l'offre <span className="muted-small">— recopiés de l'annonce, pour la carte et le comparateur</span>
      </legend>
      <div className="offer-fill">
        <button type="button" className="btn tiny" disabled={!props.draft.description.trim()} onClick={fillFromAd}>
          Compléter depuis l'annonce
        </button>
        {fillInfo && <span className="hint">{fillInfo}</span>}
      </div>
      <OfferDetailFields {...props} />
    </fieldset>
  )
}

/**
 * Delete, cancel and save buttons.
 * @param props - Mode and actions.
 * @returns The footer.
 */
function FormFooter({ editing, onDelete, onClose }: Pick<Props, 'editing' | 'onDelete' | 'onClose'>) {
  return (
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
  )
}

/**
 * Modal form to create or edit an application.
 * @param props - Initial value, mode and actions.
 * @returns The dialog.
 */
export function ApplicationForm({ initial, editing, onSubmit, onDelete, onClose }: Props) {
  const [draft, setDraft] = useState(initial)

  /**
   * Updates one field of the form.
   * @param field - Field name.
   * @param value - New value.
   */
  const setField: SetField = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  /**
   * Sends the trimmed form value.
   * @param event - Form submission.
   */
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit({ ...draft, company: draft.company.trim(), position: draft.position.trim(), url: draft.url.trim() })
  }

  const fields = { draft, setField }
  return (
    <Modal title={editing ? 'Modifier la candidature' : 'Nouvelle candidature'} onClose={onClose} onSubmit={submit}>
      <div className="grid2">
        <MainFields {...fields} />
        <OfferFields {...fields} />
        <OfferDetails {...fields} replaceDraft={setDraft} />
        <TextField
          {...fields}
          field="notes"
          label="Notes"
          wide
          rows={4}
          placeholder="Contact RH, stack, salaire, questions posées…"
        />
      </div>
      <FormFooter editing={editing} onDelete={onDelete} onClose={onClose} />
    </Modal>
  )
}
