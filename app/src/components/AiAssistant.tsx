import { useEffect, useMemo, useRef, useState } from 'react'
import { CLOUD_PROVIDERS, generateInCloud, loadKey } from '../lib/ai/cloud'
import { buildMessages, missingInputs, promptAsText, type AiOptions, type GenTarget } from '../lib/ai/prompts'
import {
  CHAT_SITES,
  chatUrl,
  loadEngineSettings,
  loadProfile,
  parseOutput,
  saveEngineSettings,
  saveProfile,
  type DocKind,
  type EngineSettings,
  type Profile,
} from '../lib/assistant'
import { download } from '../lib/io'
import type { Application } from '../lib/types'
import { CvPreview } from './CvPreview'
import { printDocument } from '../lib/printDocument'
import { EnginePicker } from './EnginePicker'

interface Props {
  apps: Application[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onSave: (id: string, kind: DocKind, text: string) => void
  /** Saves the job ad text in the application. */
  onDescription: (id: string, text: string) => void
}

type Phase = 'idle' | 'waiting' | 'streaming' | 'done' | 'error'

interface DocState {
  /** Raw answer of the model. */
  raw: string
  /** Text edited by the user, or null if untouched. */
  edited: string | null
  phase: Phase
}

const EMPTY_DOC: DocState = { raw: '', edited: null, phase: 'idle' }
const DOCUMENT_LABEL: Record<DocKind, string> = { letter: 'Lettre de motivation', cv: 'CV adapté' }
const TARGET_LABEL: Record<GenTarget, string> = { letter: '✉️ La lettre', cv: '📄 Le CV', both: '✉️ + 📄 Les deux' }
const GENERATE_LABEL: Record<GenTarget, string> = {
  letter: 'la lettre',
  cv: 'le CV adapté',
  both: 'la lettre et le CV',
}
const MILLISECONDS_PER_SECOND = 1000
const SECONDS_PER_MINUTE = 60
const PERCENT = 100
const TIMER_INTERVAL_MS = 1000

/**
 * @param target - Requested generation.
 * @returns The documents it produces.
 */
const documentsOf = (target: GenTarget): DocKind[] => (target === 'both' ? ['letter', 'cv'] : [target])

/**
 * @param phase - Generation phase.
 * @returns True while the model is working.
 */
const isRunning = (phase: Phase): boolean => phase === 'waiting' || phase === 'streaming'

/**
 * @param seconds - Elapsed time.
 * @returns "m:ss".
 */
const formatTimer = (seconds: number): string =>
  `${Math.floor(seconds / SECONDS_PER_MINUTE)}:${String(seconds % SECONDS_PER_MINUTE).padStart(2, '0')}`

/**
 * @param seconds - Duration.
 * @returns "42 s" or "1 min 5 s".
 */
const formatDuration = (seconds: number): string =>
  seconds < SECONDS_PER_MINUTE
    ? `${seconds} s`
    : `${Math.floor(seconds / SECONDS_PER_MINUTE)} min ${seconds % SECONDS_PER_MINUTE} s`

/**
 * Copies text to the clipboard, with a fallback for browsers that refuse the modern API.
 * @param text - Text to copy.
 * @returns True if the copy succeeded.
 */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const hiddenField = document.createElement('textarea')
    hiddenField.className = 'clipboard-fallback'
    hiddenField.value = text
    document.body.appendChild(hiddenField)
    hiddenField.select()
    const copied = document.execCommand('copy')
    hiddenField.remove()
    return copied
  }
}

/**
 * AI assistant page: profile, offer and engine on the left; generated letter or CV on the right.
 * @param props - Applications, selected application and save handlers.
 * @returns The page.
 */
export function AiAssistant({ apps, selectedId, onSelect, onSave, onDescription }: Props) {
  const [profile, setProfile] = useState<Profile>(loadProfile)
  const [pdfStatus, setPdfStatus] = useState('')
  const [engine, setEngine] = useState<EngineSettings>(loadEngineSettings)
  const [manualJob, setManualJob] = useState({ company: '', position: '', description: '' })
  const [options, setOptions] = useState<AiOptions>({ tone: 'formel', language: 'fr', instructions: '' })
  const [target, setTarget] = useState<GenTarget>('letter')
  /** Document currently displayed. */
  const [kind, setKind] = useState<DocKind>('letter')
  const [docs, setDocs] = useState<Record<DocKind, DocState>>({ letter: EMPTY_DOC, cv: EMPTY_DOC })
  const [cvView, setCvView] = useState<'preview' | 'edit'>('preview')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  /** Forces a render when a key changes (keys are stored outside React). */
  const [, setKeyVersion] = useState(0)
  const abortController = useRef<AbortController | null>(null)
  const startedAt = useRef(0)

  useEffect(() => saveProfile(profile), [profile])
  useEffect(() => saveEngineSettings(engine), [engine])
  useEffect(() => () => abortController.current?.abort(), [])

  const running = (['letter', 'cv'] as const).find((documentKind) => isRunning(docs[documentKind].phase)) ?? null
  useEffect(() => {
    if (!running) return
    const timer = setInterval(
      () => setElapsedSeconds(Math.round((Date.now() - startedAt.current) / MILLISECONDS_PER_SECOND)),
      TIMER_INTERVAL_MS,
    )
    return () => clearInterval(timer)
  }, [running])

  const app = apps.find((application) => application.id === selectedId) ?? null
  const description = app ? app.description : manualJob.description
  const job = app
    ? { company: app.company, position: app.position, location: app.location, contract: app.contract, description }
    : { ...manualJob }

  // Applications with a job ad first, then alphabetically.
  const sortedApps = useMemo(
    () =>
      [...apps].sort(
        (first, second) =>
          Number(!!second.description) - Number(!!first.description) || first.company.localeCompare(second.company),
      ),
    [apps],
  )

  const doc = docs[kind]
  const { body, notes } = parseOutput(doc.raw, kind)
  const output = doc.edited ?? body
  const saved = app ? (kind === 'cv' ? app.tailoredCv : app.coverLetter) : ''
  const shown = output || (doc.phase === 'idle' ? saved : '')
  const busy = running !== null
  const chatSite = CHAT_SITES.find((site) => site.id === engine.chatSite) ?? CHAT_SITES[0]
  const cloud =
    engine.engine === 'chat' ? null : (CLOUD_PROVIDERS.find((provider) => provider.id === engine.engine) ?? null)
  const missing = missingInputs({ kind: target, cv: profile.cvText, template: profile.template, job })
  if (cloud && !loadKey(cloud.id).key) missing.push(`ta clé ${cloud.name} (étape 3)`)

  /**
   * @param documentKind - Letter or CV.
   * @returns Its current text (edited or generated).
   */
  const documentText = (documentKind: DocKind): string =>
    docs[documentKind].edited ?? parseOutput(docs[documentKind].raw, documentKind).body

  /**
   * Updates the state of one document.
   * @param documentKind - Letter or CV.
   * @param change - Computes the new state from the current one.
   */
  const updateDoc = (documentKind: DocKind, change: (current: DocState) => DocState) => {
    setDocs((all) => ({ ...all, [documentKind]: change(all[documentKind]) }))
  }

  /**
   * @returns The messages for the current profile, offer and options.
   */
  const messages = () =>
    buildMessages(
      { kind: target, cv: profile.cvText, template: profile.template, job, options },
      new Date().toLocaleDateString('fr-FR'),
    )

  /**
   * Copy-paste mode: copies the request and opens the chosen chat website, prefilled when the site allows it.
   * The tab is opened right away (not after an await) so the browser does not block it as a popup.
   * @param site - Chat website to open; omitted for "Copier seulement".
   */
  const copyPrompt = async (site?: (typeof CHAT_SITES)[number]) => {
    setError('')
    const text = promptAsText(messages())
    const copying = copyText(text)
    const destination = site ? chatUrl(site, text) : null
    if (destination) window.open(destination.url, '_blank', 'noopener')
    const copied = await copying
    if (site && destination?.prefilled) {
      setInfo(
        `${site.name} s'ouvre avec la demande déjà écrite : vérifie-la et envoie. Si le champ est vide, colle-la (Ctrl+V), elle est aussi dans le presse-papiers. Copie ensuite la réponse et colle-la à l'étape 2.`,
      )
      return
    }
    if (!copied) {
      setError('Copie automatique impossible : ouvre « Voir la demande » ci-dessous et copie le texte à la main.')
      return
    }
    setInfo(
      site
        ? `Demande copiée${site.prefill ? ' (trop longue pour être préremplie)' : ''}. Dans ${site.name}, colle-la (Ctrl+V) et envoie. Quand la réponse est écrite, clique sur « Copier » en haut de son bloc et colle-la à l'étape 2.`
        : 'Demande copiée. Colle-la (Ctrl+V) dans ton IA, puis colle sa réponse à l’étape 2.',
    )
  }

  /**
   * Extracts the text of the imported CV.
   * @param file - PDF picked by the user.
   */
  const importCvPdf = async (file: File | undefined) => {
    if (!file) return
    setPdfStatus('Lecture du PDF…')
    try {
      // Loaded on demand: pdf.js is heavy.
      const { pdfToText } = await import('../lib/pdf')
      const text = await pdfToText(file)
      if (!text) throw new Error('aucun texte trouvé (PDF scanné en image ?)')
      setProfile((current) => ({ ...current, cvText: text, cvFileName: file.name }))
      setPdfStatus(`✓ Texte extrait de ${file.name} — relis-le et corrige si besoin.`)
    } catch (pdfError) {
      setPdfStatus(`Impossible de lire ce PDF : ${(pdfError as Error).message}. Colle le texte du CV à la place.`)
    }
  }

  /** Generates the requested document(s) with the chosen online service, streaming the text. */
  const generate = async () => {
    if (!cloud) return
    abortController.current?.abort()
    const controller = new AbortController()
    abortController.current = controller
    const kinds = documentsOf(target)
    /**
     * Updates every requested document.
     * @param change - Computes the new state from the current one.
     */
    const updateAll = (change: (current: DocState) => DocState) => {
      kinds.forEach((documentKind) => updateDoc(documentKind, change))
    }
    const requestMessages = messages()
    startedAt.current = Date.now()
    setElapsedSeconds(0)
    setError('')
    setInfo('')
    updateAll(() => ({ raw: '', edited: null, phase: 'waiting' }))
    let receivedText = false
    /**
     * Adds a streamed piece of text to the requested documents.
     * @param text - Text received from the service.
     */
    const appendText = (text: string) => {
      receivedText = true
      updateAll((current) => ({ ...current, raw: current.raw + text, phase: 'streaming' }))
    }
    try {
      const model = engine.cloudModel[cloud.id]
      if (!model) throw new Error(`Clique sur « Vérifier » à côté de ta clé ${cloud.name} pour choisir un modèle.`)
      const result = await generateInCloud(
        cloud.id,
        loadKey(cloud.id).key,
        model,
        requestMessages,
        appendText,
        controller.signal,
      )
      if (controller.signal.aborted) {
        updateAll((current) => ({ ...current, phase: receivedText ? 'done' : 'idle' }))
        return
      }
      if (!receivedText)
        throw new Error("Le modèle n'a produit aucun texte. Réessaie, ou choisis un autre modèle ou moteur.")
      const seconds = Math.round((Date.now() - startedAt.current) / MILLISECONDS_PER_SECOND)
      updateAll((current) => ({ ...current, phase: 'done' }))
      setInfo(
        result.truncated
          ? `Texte coupé : le modèle a atteint sa limite de longueur. Régénère, ou raccourcis l'annonce.`
          : `Généré en ${formatDuration(seconds)} avec ${cloud.name} · ${model}. Relis attentivement : une IA peut se tromper.`,
      )
    } catch (generationError) {
      // Only a click on "Arrêter" is silent: any other error is shown.
      if (controller.signal.aborted) {
        updateAll((current) => ({ ...current, phase: receivedText ? 'done' : 'idle' }))
        return
      }
      setError((generationError as Error).message || String(generationError))
      updateAll((current) => ({ ...current, phase: 'error' }))
    }
  }

  /** Prints the displayed document alone on one A4 page and says whether it had to be shrunk. */
  const printDisplayedDocument = () => {
    setError('')
    const title = kind === 'cv' ? 'CV' : 'Lettre de motivation'
    const subject = kind === 'cv' ? 'Le CV' : 'La lettre'
    printDocument(kind, shown, `${title} ${job.company || ''}`.trim())
      .then(({ scale, overflow }) => {
        if (overflow) {
          setError(
            `${subject} est trop long pour une page, même avec le texte réduit : le bas est coupé. Raccourcis-le (bouton « Modifier ») puis réimprime.`,
          )
        } else if (scale < 1) {
          setInfo(
            `${subject} dépassait une page : le texte a été réduit à ${Math.round(scale * PERCENT)} % pour tenir sur une seule. Raccourcis-le si c'est trop petit.`,
          )
        } else {
          setInfo(
            `${subject} tient sur une page. Pour un PDF, choisis « Enregistrer au format PDF » comme destination.`,
          )
        }
      })
      .catch((printError) => setError(`Impression impossible : ${(printError as Error).message}`))
  }

  /** Saves the displayed document (or both documents) in the application. */
  const saveToApplication = () => {
    if (!app) return
    const kinds = target === 'both' ? documentsOf('both').filter((documentKind) => documentText(documentKind)) : [kind]
    kinds.forEach((documentKind) =>
      onSave(app.id, documentKind, documentKind === kind ? output : documentText(documentKind)),
    )
    const names = kinds.map((documentKind) => DOCUMENT_LABEL[documentKind]).join(' et ')
    setInfo(`${names} enregistré${kinds.length > 1 ? 's' : '(e)'} dans la fiche ${app.company}.`)
  }

  const fileSlug = (job.company || 'candidature').toLowerCase().replace(/[^a-z0-9]+/gi, '-')

  return (
    <div className="letter-layout">
      <div className="letter-inputs">
        <section className="panel">
          <h3>
            1 · Mon profil <span className="muted-small">enregistré uniquement dans ce navigateur</span>
          </h3>
          <label className="drop">
            <input
              type="file"
              accept="application/pdf"
              onChange={(event) => void importCvPdf(event.target.files?.[0])}
            />
            <span>
              📄 {profile.cvFileName ? `${profile.cvFileName} — importer un autre PDF` : 'Importer mon CV (PDF)'}
            </span>
          </label>
          {pdfStatus && <p className="hint">{pdfStatus}</p>}
          <p className="muted-small">
            Ton CV est nécessaire. La lettre modèle est facultative : si tu n'as jamais écrit de lettre, l'IA en
            rédigera une à partir de ton CV.
          </p>
          <label className="field">
            <span>Texte du CV *</span>
            <textarea
              rows={6}
              placeholder="Importe ton PDF ci-dessus (le texte est extrait sur ton ordinateur), ou colle ici le texte de ton CV…"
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
              placeholder="Si tu as déjà écrit une lettre, colle-la : l'IA garde ton style et l'adapte à chaque offre. Jamais écrit de lettre ? Laisse vide."
              value={profile.template}
              onChange={(event) => setProfile({ ...profile, template: event.target.value })}
            />
          </label>
        </section>

        <section className="panel">
          <h3>2 · L'offre</h3>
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
          {!app && (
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
          <label className="field">
            <span>
              Annonce{' '}
              {app && (
                <span className="muted-small">
                  {app.description ? '— reprise de la fiche' : '— enregistrée dans la fiche dès que tu la colles'}
                </span>
              )}
            </span>
            <textarea
              rows={6}
              placeholder="Colle ici le texte de l'annonce (missions, profil recherché…)"
              value={description}
              onChange={(event) =>
                app
                  ? onDescription(app.id, event.target.value)
                  : setManualJob({ ...manualJob, description: event.target.value })
              }
            />
          </label>
          {app && !app.description && (
            <p className="hint">
              Cette fiche n'a pas encore le texte de l'annonce.{' '}
              {app.url ? (
                <>
                  <a href={app.url} target="_blank" rel="noreferrer">
                    Ouvrir l'offre ↗
                  </a>
                  , copie son texte et colle-le ci-dessus.
                </>
              ) : (
                'Copie le texte depuis le site de l’offre et colle-le ci-dessus.'
              )}{' '}
              Astuce : l'extension Chrome l'enregistre automatiquement quand tu ajoutes une offre.
            </p>
          )}
          <div className="grid2 compact">
            <label className="field">
              Ton (lettre)
              <select
                value={options.tone}
                onChange={(event) => setOptions({ ...options, tone: event.target.value as AiOptions['tone'] })}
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
                onChange={(event) => setOptions({ ...options, language: event.target.value as AiOptions['language'] })}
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
              onChange={(event) => setOptions({ ...options, instructions: event.target.value })}
            />
          </label>
        </section>

        <EnginePicker
          value={engine}
          onChange={setEngine}
          disabled={busy}
          onKeyChange={() => setKeyVersion((version) => version + 1)}
        />
      </div>

      <section className="panel letter-output">
        <header className="output-head">
          <span className="muted-small">Je veux générer :</span>
          <div className="seg" role="radiogroup" aria-label="Document à générer">
            {(['letter', 'cv', 'both'] as const).map((option) => (
              <button
                key={option}
                role="radio"
                aria-checked={target === option}
                className={target === option ? 'active' : ''}
                disabled={busy}
                onClick={() => {
                  setTarget(option)
                  if (option !== 'both') setKind(option)
                }}
              >
                {TARGET_LABEL[option]}
              </button>
            ))}
          </div>
          <div className="actions">
            {kind === 'cv' && shown && (
              <button
                className="btn ghost"
                onClick={() => setCvView(cvView === 'preview' ? 'edit' : 'preview')}
                disabled={busy}
              >
                {cvView === 'preview' ? 'Modifier' : 'Aperçu'}
              </button>
            )}
            <button
              className="btn ghost"
              disabled={!shown || busy}
              onClick={() =>
                void copyText(shown).then((copied) =>
                  copied
                    ? setInfo('Copié dans le presse-papiers.')
                    : setError('Copie impossible : sélectionne le texte et copie-le à la main.'),
                )
              }
            >
              Copier
            </button>
            {kind === 'letter' && (
              <button
                className="btn ghost"
                disabled={!shown || busy}
                onClick={() => download(`lettre-${fileSlug}.txt`, shown, 'text/plain;charset=utf-8')}
              >
                .txt
              </button>
            )}
            <button
              className="btn ghost"
              disabled={!shown || busy}
              onClick={printDisplayedDocument}
              title="Une page A4. Choisis « Enregistrer au format PDF » dans la fenêtre d'impression pour obtenir un PDF."
            >
              PDF / Imprimer
            </button>
            {app && (
              <button className="btn" disabled={!output || busy} onClick={saveToApplication}>
                {target === 'both' ? 'Enregistrer les deux dans la fiche' : 'Enregistrer dans la fiche'}
              </button>
            )}
          </div>
        </header>

        {engine.engine === 'chat' ? (
          <div className="chat-steps">
            <div className="chat-step">
              <strong>1. Copie la demande et ouvre ton IA</strong>
              <div className="actions">
                <select
                  aria-label="Mon IA"
                  value={engine.chatSite}
                  onChange={(event) =>
                    setEngine({ ...engine, chatSite: event.target.value as EngineSettings['chatSite'] })
                  }
                >
                  {CHAT_SITES.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.name}
                    </option>
                  ))}
                </select>
                <button className="btn primary" disabled={missing.length > 0} onClick={() => void copyPrompt(chatSite)}>
                  Copier et ouvrir {chatSite.name} ↗
                </button>
                <button
                  className="btn ghost"
                  disabled={missing.length > 0}
                  onClick={() => void copyPrompt()}
                  title="Pour une autre IA que celles de la liste"
                >
                  Copier seulement
                </button>
              </div>
              {missing.length > 0 ? (
                <span className="hint">Il manque : {missing.join(', ')}.</span>
              ) : (
                <details className="explain">
                  <summary>Voir la demande envoyée à l'IA</summary>
                  <pre className="prompt-preview">{promptAsText(messages())}</pre>
                </details>
              )}
            </div>
            <label className="chat-step">
              <strong>2. Colle ici la réponse de l'IA</strong>
              <span className="hint">
                Dans ton IA, clique sur « Copier » en haut du bloc de réponse, puis colle ici (Ctrl+V).
              </span>
              <textarea
                rows={3}
                placeholder="Colle la réponse complète ici…"
                value={docs[documentsOf(target)[0]].raw}
                onChange={(event) => {
                  const raw = event.target.value
                  documentsOf(target).forEach((documentKind) =>
                    updateDoc(documentKind, () => ({ raw, edited: null, phase: raw.trim() ? 'done' : 'idle' })),
                  )
                  setInfo(
                    raw.trim() ? 'Réponse mise en forme ci-dessous. Relis attentivement : une IA peut se tromper.' : '',
                  )
                }}
              />
            </label>
          </div>
        ) : (
          <div className="generate-row">
            {running ? (
              <button className="btn big" onClick={() => abortController.current?.abort()}>
                ■ Arrêter ({formatTimer(elapsedSeconds)})
              </button>
            ) : (
              <button className="btn primary big" disabled={missing.length > 0} onClick={() => void generate()}>
                ✨ {doc.raw ? 'Régénérer' : 'Générer'} {GENERATE_LABEL[target]}
              </button>
            )}
            {!running && missing.length > 0 && <span className="hint">Il manque : {missing.join(', ')}.</span>}
            {running && !documentsOf(target).includes(running) && (
              <span className="hint">Génération du document « {DOCUMENT_LABEL[running]} » en cours…</span>
            )}
          </div>
        )}

        {target === 'both' && (
          <div className="seg view-tabs" role="tablist" aria-label="Document affiché">
            {(['letter', 'cv'] as const).map((documentKind) => (
              <button
                key={documentKind}
                role="tab"
                aria-selected={kind === documentKind}
                className={kind === documentKind ? 'active' : ''}
                onClick={() => setKind(documentKind)}
              >
                Voir {documentKind === 'letter' ? 'la lettre' : 'le CV'}
              </button>
            ))}
          </div>
        )}

        {error && <p className="alert">{error}</p>}
        {info && !error && <p className="info">{info}</p>}

        {doc.phase === 'waiting' && (
          <p className="thinking">L'IA lit ton CV et l'annonce… ({formatTimer(elapsedSeconds)})</p>
        )}

        {doc.phase !== 'waiting' &&
          (shown ? (
            <>
              {doc.phase === 'idle' && saved && <p className="muted-small">Version enregistrée dans la fiche :</p>}
              {kind === 'cv' && cvView === 'preview' ? (
                <div className="cv-scroll">
                  <CvPreview markdown={shown} />
                </div>
              ) : (
                <textarea
                  className={`letter-text ${kind === 'cv' ? 'mono' : ''}`}
                  value={shown}
                  readOnly={busy}
                  onChange={(event) => updateDoc(kind, (current) => ({ ...current, edited: event.target.value }))}
                  aria-label={DOCUMENT_LABEL[kind]}
                />
              )}
            </>
          ) : (
            <div className="placeholder">
              <p>Renseigne ton profil et une offre, choisis ton IA, puis suis les étapes ci-dessus.</p>
              <p className="muted-small">
                L'IA a pour consigne de ne rien inventer et de garder ton style, mais relis toujours le résultat avant
                de l'envoyer.
              </p>
            </div>
          ))}

        {notes.length > 0 && (
          <div className="notes">
            <h4>À vérifier</h4>
            <ul>
              {notes.map((note, index) => (
                <li key={index}>{note}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  )
}
