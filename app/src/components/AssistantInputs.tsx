import { useState } from 'react'
import type { AiOptions } from '../lib/ai/prompts'
import type { Profile } from '../lib/assistant'
import type { Application } from '../lib/types'
import type { Assistant } from '../lib/useAssistant'

interface OfferProps {
  assistant: Assistant
  apps: Application[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onDescription: (id: string, text: string) => void
}

/**
 * Reads the text of a CV in PDF, in the browser.
 * @param file - PDF picked by the user.
 * @returns The extracted text.
 * @throws Error if the PDF holds no text.
 */
async function readCvPdf(file: File): Promise<string> {
  // Loaded on demand: pdf.js is heavy.
  const { pdfToText } = await import('../lib/pdf')
  const text = await pdfToText(file)
  if (!text) throw new Error('aucun texte trouvé (PDF scanné en image ?)')
  return text
}

/**
 * Button that imports the CV from a PDF, with the reading status.
 * @param props - Profile and setter.
 * @param props.profile - Current profile.
 * @param props.onProfile - Updates the profile.
 * @returns The import button and its status.
 */
function CvPdfImport({
  profile,
  onProfile,
}: {
  profile: Profile
  onProfile: (change: (current: Profile) => Profile) => void
}) {
  const [pdfStatus, setPdfStatus] = useState('')
  /**
   * Extracts the text of the imported CV.
   * @param file - PDF picked by the user.
   */
  const importCvPdf = async (file: File | undefined) => {
    if (!file) return
    setPdfStatus('Lecture du PDF…')
    try {
      const text = await readCvPdf(file)
      onProfile((current) => ({ ...current, cvText: text, cvFileName: file.name }))
      setPdfStatus(`✓ Texte extrait de ${file.name} — relisez-le et corrigez si besoin.`)
    } catch (pdfError) {
      setPdfStatus(`Impossible de lire ce PDF : ${(pdfError as Error).message}. Collez le texte du CV à la place.`)
    }
  }
  return (
    <>
      <label className="drop">
        <input type="file" accept="application/pdf" onChange={(event) => void importCvPdf(event.target.files?.[0])} />
        <span>📄 {profile.cvFileName ? `${profile.cvFileName} — importer un autre PDF` : 'Importer mon CV (PDF)'}</span>
      </label>
      {pdfStatus && <p className="hint">{pdfStatus}</p>}
    </>
  )
}

/**
 * Step 1: the CV and the template letter.
 * @param props - Assistant state.
 * @param props.assistant - Assistant state.
 * @returns The profile panel.
 */
export function ProfilePanel({ assistant }: { assistant: Assistant }) {
  const { profile, setProfile } = assistant
  return (
    <section className="panel">
      <h3>
        1 · Mon profil <span className="muted-small">enregistré uniquement dans ce navigateur</span>
      </h3>
      <CvPdfImport profile={profile} onProfile={setProfile} />
      <p className="muted-small">
        Votre CV est nécessaire. La lettre modèle est facultative : si vous n'avez jamais écrit de lettre, l'IA en
        rédigera une à partir de votre CV.
      </p>
      <label className="field">
        <span>Texte du CV *</span>
        <textarea
          rows={6}
          placeholder="Importez votre PDF ci-dessus (le texte est extrait sur votre ordinateur), ou collez ici le texte de votre CV…"
          value={profile.cvText}
          onChange={(event) => setProfile({ ...profile, cvText: event.target.value })}
        />
      </label>
      <label className="field">
        <span>
          Lettre de motivation modèle <span className="muted-small">(facultatif)</span>
        </span>
        <textarea
          rows={6}
          placeholder="Si vous avez déjà écrit une lettre, collez-la : l'IA garde votre style et l'adapte à chaque offre. Jamais écrit de lettre ? Laissez vide."
          value={profile.template}
          onChange={(event) => setProfile({ ...profile, template: event.target.value })}
        />
      </label>
    </section>
  )
}

/**
 * Choice of the application, or company and position typed by hand.
 * @param props - Assistant state, applications and selection.
 * @returns The menu and, without an application, the two inputs.
 */
function OfferChoice({ assistant, apps, selectedId, onSelect }: Omit<OfferProps, 'onDescription'>) {
  const { manualJob, setManualJob } = assistant
  // Applications with a job ad first, then alphabetically.
  const sortedApps = [...apps].sort(
    (first, second) =>
      Number(!!second.description) - Number(!!first.description) || first.company.localeCompare(second.company),
  )
  return (
    <>
      <select
        value={selectedId ?? ''}
        onChange={(event) => onSelect(event.target.value || null)}
        aria-label="Candidature"
      >
        <option value="">— Saisie manuelle —</option>
        {sortedApps.map((application) => (
          <option key={application.id} value={application.id}>
            {application.company} — {application.position}
            {application.description ? '' : ' (sans annonce)'}
          </option>
        ))}
      </select>
      {!assistant.app && (
        <div className="grid2 compact">
          <input
            placeholder="Entreprise"
            value={manualJob.company}
            onChange={(event) => setManualJob({ ...manualJob, company: event.target.value })}
          />
          <input
            placeholder="Poste"
            value={manualJob.position}
            onChange={(event) => setManualJob({ ...manualJob, position: event.target.value })}
          />
        </div>
      )}
    </>
  )
}

/**
 * Explains how to add the job ad to an application that has none.
 * @param props - The application.
 * @param props.app - Application without a job ad.
 * @returns The hint.
 */
function MissingAdHint({ app }: { app: Application }) {
  return (
    <p className="hint">
      Cette fiche n'a pas encore le texte de l'annonce.{' '}
      {app.url ? (
        <>
          <a href={app.url} target="_blank" rel="noreferrer">
            Ouvrir l'offre ↗
          </a>
          , copiez son texte et collez-le ci-dessus.
        </>
      ) : (
        'Copiez le texte depuis le site de l’offre et collez-le ci-dessus.'
      )}{' '}
      Astuce : l'extension Chrome l'enregistre automatiquement quand vous ajoutez une offre.
    </p>
  )
}

/**
 * Job ad text, saved in the application when there is one.
 * @param props - Assistant state and save action.
 * @returns The field and, when the application has no ad, a hint.
 */
function AdField({ assistant, onDescription }: Pick<OfferProps, 'assistant' | 'onDescription'>) {
  const { app, manualJob, setManualJob } = assistant
  return (
    <>
      <label className="field">
        <span>
          Annonce{' '}
          {app && (
            <span className="muted-small">
              {app.description ? '— reprise de la fiche' : '— enregistrée dans la fiche dès que vous la collez'}
            </span>
          )}
        </span>
        <textarea
          rows={6}
          placeholder="Collez ici le texte de l'annonce (missions, profil recherché…)"
          value={assistant.job.description}
          onChange={(event) =>
            app
              ? onDescription(app.id, event.target.value)
              : setManualJob({ ...manualJob, description: event.target.value })
          }
        />
      </label>
      {app && !app.description && <MissingAdHint app={app} />}
    </>
  )
}

/**
 * Tone, language and extra instructions.
 * @param props - Options and setter.
 * @param props.options - Current options.
 * @param props.onOptions - Saves new options.
 * @returns The fields.
 */
function OptionFields({ options, onOptions }: { options: AiOptions; onOptions: (options: AiOptions) => void }) {
  return (
    <>
      <div className="grid2 compact">
        <label className="field">
          Ton (lettre)
          <select
            value={options.tone}
            onChange={(event) => onOptions({ ...options, tone: event.target.value as AiOptions['tone'] })}
          >
            <option value="formel">Formel</option>
            <option value="dynamique">Dynamique</option>
            <option value="sobre">Sobre</option>
          </select>
        </label>
        <label className="field">
          Langue
          <select
            value={options.language}
            onChange={(event) => onOptions({ ...options, language: event.target.value as AiOptions['language'] })}
          >
            <option value="fr">Français</option>
            <option value="en">Anglais</option>
          </select>
        </label>
      </div>
      <label className="field">
        Consignes (facultatif)
        <input
          placeholder="ex. insister sur mon projet de fin d'études, disponible dès mars…"
          value={options.instructions}
          onChange={(event) => onOptions({ ...options, instructions: event.target.value })}
        />
      </label>
    </>
  )
}

/**
 * Step 2: the offer and the writing options.
 * @param props - Assistant state, applications, selection and save action.
 * @returns The offer panel.
 */
export function OfferPanel(props: OfferProps) {
  return (
    <section className="panel">
      <h3>2 · L'offre</h3>
      <OfferChoice {...props} />
      <AdField assistant={props.assistant} onDescription={props.onDescription} />
      <OptionFields options={props.assistant.options} onOptions={props.assistant.setOptions} />
    </section>
  )
}
