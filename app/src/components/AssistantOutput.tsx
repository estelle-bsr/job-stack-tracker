import type { GenTarget } from '../lib/ai/prompts'
import { CHAT_SITES, chatUrl, type ChatSite, type DocKind, type EngineSettings } from '../lib/assistant'
import { promptAsText } from '../lib/ai/prompts'
import { copyText, download } from '../lib/io'
import { printDocument } from '../lib/printDocument'
import { documentsOf, type Assistant, type DisplayedDocument } from '../lib/useAssistant'
import { documentText, formatTimer, type Notice } from '../lib/useGeneration'
import { CvPreview } from './CvPreview'

interface OutputProps {
  assistant: Assistant
  display: DisplayedDocument
  onSave: (id: string, kind: DocKind, text: string) => void
}

const DOCUMENT_LABEL: Record<DocKind, string> = { letter: 'Lettre de motivation', cv: 'CV adapté' }
const TARGET_LABEL: Record<GenTarget, string> = { letter: '✉️ La lettre', cv: '📄 Le CV', both: '✉️ + 📄 Les deux' }
const GENERATE_LABEL: Record<GenTarget, string> = {
  letter: 'la lettre',
  cv: 'le CV adapté',
  both: 'la lettre et le CV',
}
const PERCENT = 100

/**
 * Copy-paste mode: copies the request and opens the chosen chat website, prefilled when the site allows it.
 * The tab is opened right away (not after an await) so the browser does not block it as a popup.
 * @param assistant - Assistant state.
 * @param site - Chat website to open; omitted for "Copier seulement".
 */
async function copyPrompt(assistant: Assistant, site?: ChatSite) {
  const text = promptAsText(assistant.messages())
  const copying = copyText(text)
  const destination = site ? chatUrl(site, text) : null
  if (destination) window.open(destination.url, '_blank', 'noopener')
  const copied = await copying
  assistant.setNotice(copyPromptNotice(site, destination?.prefilled ?? false, copied))
}

/**
 * @param site - Chat website opened, if any.
 * @param prefilled - True if the request was written in the site's address.
 * @param copied - True if the request is in the clipboard.
 * @returns What to do next.
 */
function copyPromptNotice(site: ChatSite | undefined, prefilled: boolean, copied: boolean): Notice {
  if (site && prefilled) {
    return {
      kind: 'info',
      text: `${site.name} s'ouvre avec la demande déjà écrite : vérifiez-la et envoyez-la. Si le champ est vide, collez-la (Ctrl+V), elle est aussi dans le presse-papiers. Copiez ensuite la réponse et collez-la à l'étape 2.`,
    }
  }
  if (!copied) {
    return {
      kind: 'error',
      text: 'Copie automatique impossible : ouvrez « Voir la demande » ci-dessous et copiez le texte à la main.',
    }
  }
  return {
    kind: 'info',
    text: site
      ? `Demande copiée${site.prefill ? ' (trop longue pour être préremplie)' : ''}. Dans ${site.name}, collez-la (Ctrl+V) et envoyez-la. Quand la réponse est écrite, cliquez sur « Copier » en haut de son bloc et collez-la à l'étape 2.`
      : 'Demande copiée. Collez-la (Ctrl+V) dans votre IA, puis collez sa réponse à l’étape 2.',
  }
}

/**
 * Prints the displayed document alone on one A4 page and says whether it had to be shrunk.
 * @param assistant - Assistant state.
 * @param shown - Text of the displayed document.
 */
function printDisplayedDocument(assistant: Assistant, shown: string) {
  const { kind, job, setNotice } = assistant
  const title = kind === 'cv' ? 'CV' : 'Lettre de motivation'
  const subject = kind === 'cv' ? 'Le CV' : 'La lettre'
  printDocument(kind, shown, `${title} ${job.company || ''}`.trim())
    .then(({ scale, overflow }) => {
      if (overflow) {
        setNotice({
          kind: 'error',
          text: `${subject} est trop long pour une page, même avec le texte réduit : le bas est coupé. Raccourcissez-le (bouton « Modifier ») puis réimprimez.`,
        })
      } else if (scale < 1) {
        setNotice({
          kind: 'info',
          text: `${subject} dépassait une page : le texte a été réduit à ${Math.round(scale * PERCENT)} % pour tenir sur une seule. Raccourcissez-le si c'est trop petit.`,
        })
      } else {
        setNotice({
          kind: 'info',
          text: `${subject} tient sur une page. Pour un PDF, choisissez « Enregistrer au format PDF » comme destination.`,
        })
      }
    })
    .catch((printError) =>
      setNotice({ kind: 'error', text: `Impression impossible : ${(printError as Error).message}` }),
    )
}

/**
 * Saves the displayed document (or both documents) in the application.
 * @param props - Assistant state, displayed document and save action.
 */
function saveToApplication({ assistant, display, onSave }: OutputProps) {
  const { app, kind, target, generation } = assistant
  if (!app) return
  const kinds =
    target === 'both'
      ? documentsOf('both').filter((documentKind) => documentText(generation.docs, documentKind))
      : [kind]
  kinds.forEach((documentKind) =>
    onSave(app.id, documentKind, documentKind === kind ? display.output : documentText(generation.docs, documentKind)),
  )
  const names = kinds.map((documentKind) => DOCUMENT_LABEL[documentKind]).join(' et ')
  assistant.setNotice({
    kind: 'info',
    text: `${names} enregistré${kinds.length > 1 ? 's' : '(e)'} dans la fiche ${app.company}.`,
  })
}

/**
 * Letter, CV or both.
 * @param props - Assistant state.
 * @param props.assistant - Assistant state.
 * @returns The switch.
 */
function TargetSwitch({ assistant }: { assistant: Assistant }) {
  return (
    <div className="seg" role="radiogroup" aria-label="Document à générer">
      {(['letter', 'cv', 'both'] as const).map((option) => (
        <button
          key={option}
          role="radio"
          aria-checked={assistant.target === option}
          className={assistant.target === option ? 'active' : ''}
          disabled={assistant.busy}
          onClick={() => {
            assistant.setTarget(option)
            if (option !== 'both') assistant.setKind(option)
          }}
        >
          {TARGET_LABEL[option]}
        </button>
      ))}
    </div>
  )
}

/**
 * Copy, download and print buttons of the displayed document.
 * @param props - Assistant state and displayed document.
 * @returns The buttons.
 */
function ExportButtons({ assistant, display }: Omit<OutputProps, 'onSave'>) {
  const { kind, busy, job, setNotice } = assistant
  const { shown } = display
  const fileSlug = (job.company || 'candidature').toLowerCase().replace(/[^a-z0-9]+/gi, '-')
  /** Copies the displayed document and says whether it worked. */
  const copyShown = async () => {
    const copied = await copyText(shown)
    setNotice(
      copied
        ? { kind: 'info', text: 'Copié dans le presse-papiers.' }
        : { kind: 'error', text: 'Copie impossible : sélectionnez le texte et copiez-le à la main.' },
    )
  }
  return (
    <>
      <button className="btn ghost" disabled={!shown || busy} onClick={() => void copyShown()}>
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
        onClick={() => printDisplayedDocument(assistant, shown)}
        title="Une page A4. Choisissez « Enregistrer au format PDF » dans la fenêtre d'impression pour obtenir un PDF."
      >
        PDF / Imprimer
      </button>
    </>
  )
}

/**
 * Top of the output panel: what to generate, and the actions on the displayed document.
 * @param props - Assistant state, displayed document and save action.
 * @returns The header.
 */
export function OutputHeader(props: OutputProps) {
  const { assistant, display } = props
  const { kind, busy, cvView, setCvView, app, target } = assistant
  return (
    <header className="output-head">
      <span className="muted-small">Je veux générer :</span>
      <TargetSwitch assistant={assistant} />
      <div className="actions">
        {kind === 'cv' && display.shown && (
          <button
            className="btn ghost"
            onClick={() => setCvView(cvView === 'preview' ? 'edit' : 'preview')}
            disabled={busy}
          >
            {cvView === 'preview' ? 'Modifier' : 'Aperçu'}
          </button>
        )}
        <ExportButtons assistant={assistant} display={display} />
        {app && (
          <button className="btn" disabled={!display.output || busy} onClick={() => saveToApplication(props)}>
            {target === 'both' ? 'Enregistrer les deux dans la fiche' : 'Enregistrer dans la fiche'}
          </button>
        )}
      </div>
    </header>
  )
}

/**
 * Menu of the chat websites.
 * @param props - Assistant state.
 * @param props.assistant - Assistant state.
 * @returns The menu.
 */
function ChatSiteSelect({ assistant }: { assistant: Assistant }) {
  const { engine, setEngine } = assistant
  return (
    <select
      aria-label="Mon IA"
      value={engine.chatSite}
      onChange={(event) => setEngine({ ...engine, chatSite: event.target.value as EngineSettings['chatSite'] })}
    >
      {CHAT_SITES.map((site) => (
        <option key={site.id} value={site.id}>
          {site.name}
        </option>
      ))}
    </select>
  )
}

/**
 * Copy-paste step 1: choose the chat website, copy the request and open it.
 * @param props - Assistant state.
 * @param props.assistant - Assistant state.
 * @returns The step.
 */
function CopyStep({ assistant }: { assistant: Assistant }) {
  const { engine, missing } = assistant
  const chatSite = CHAT_SITES.find((site) => site.id === engine.chatSite) ?? CHAT_SITES[0]
  return (
    <div className="chat-step">
      <strong>1. Copiez la demande et ouvrez votre IA</strong>
      <div className="actions">
        <ChatSiteSelect assistant={assistant} />
        <button
          className="btn primary"
          disabled={missing.length > 0}
          onClick={() => void copyPrompt(assistant, chatSite)}
        >
          Copier et ouvrir {chatSite.name} ↗
        </button>
        <button
          className="btn ghost"
          disabled={missing.length > 0}
          onClick={() => void copyPrompt(assistant)}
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
          <pre className="prompt-preview">{promptAsText(assistant.messages())}</pre>
        </details>
      )}
    </div>
  )
}

/**
 * Copy-paste step 2: paste the answer of the chat website.
 * @param props - Assistant state.
 * @param props.assistant - Assistant state.
 * @returns The step.
 */
function PasteStep({ assistant }: { assistant: Assistant }) {
  const { target, generation, setNotice } = assistant
  const kinds = documentsOf(target)
  return (
    <label className="chat-step">
      <strong>2. Collez ici la réponse de l'IA</strong>
      <span className="hint">
        Dans votre IA, cliquez sur « Copier » en haut du bloc de réponse, puis collez ici (Ctrl+V).
      </span>
      <textarea
        rows={3}
        placeholder="Collez la réponse complète ici…"
        value={generation.docs[kinds[0]].raw}
        onChange={(event) => {
          const raw = event.target.value
          generation.updateDocs(kinds, () => ({ raw, edited: null, phase: raw.trim() ? 'done' : 'idle' }))
          setNotice(
            raw.trim()
              ? {
                  kind: 'info',
                  text: 'Réponse mise en forme ci-dessous. Relisez attentivement : une IA peut se tromper.',
                }
              : null,
          )
        }}
      />
    </label>
  )
}

/**
 * The two copy-paste steps, or the "Générer" button of an online service.
 * @param props - Assistant state and displayed document.
 * @returns The steps or the button.
 */
export function GenerationControls({ assistant, display }: Omit<OutputProps, 'onSave'>) {
  if (assistant.engine.engine === 'chat') {
    return (
      <div className="chat-steps">
        <CopyStep assistant={assistant} />
        <PasteStep assistant={assistant} />
      </div>
    )
  }
  return <GenerateRow assistant={assistant} display={display} />
}

/**
 * "Générer" button, or "Arrêter" with the timer while the model writes.
 * @param props - Assistant state and displayed document.
 * @returns The row.
 */
function GenerateRow({ assistant, display }: Omit<OutputProps, 'onSave'>) {
  const { generation, missing, target, cloud, engine } = assistant
  const { running } = generation
  /** Generates the requested documents with the chosen service. */
  const generate = () => {
    if (!cloud) return
    const request = {
      cloud,
      model: engine.cloudModel[cloud.id],
      messages: assistant.messages(),
      kinds: documentsOf(target),
    }
    void generation.generate(request, assistant.setNotice)
  }
  return (
    <div className="generate-row">
      {running ? (
        <button className="btn big" onClick={generation.stop}>
          ■ Arrêter ({formatTimer(generation.elapsedSeconds)})
        </button>
      ) : (
        <button className="btn primary big" disabled={missing.length > 0} onClick={generate}>
          ✨ {display.doc.raw ? 'Régénérer' : 'Générer'} {GENERATE_LABEL[target]}
        </button>
      )}
      {!running && missing.length > 0 && <span className="hint">Il manque : {missing.join(', ')}.</span>}
      {running && !documentsOf(target).includes(running) && (
        <span className="hint">Génération du document « {DOCUMENT_LABEL[running]} » en cours…</span>
      )}
    </div>
  )
}

/**
 * Tabs to switch between the letter and the CV when both are generated.
 * @param props - Assistant state.
 * @param props.assistant - Assistant state.
 * @returns The tabs, or nothing.
 */
export function ViewTabs({ assistant }: { assistant: Assistant }) {
  if (assistant.target !== 'both') return null
  return (
    <div className="seg view-tabs" role="tablist" aria-label="Document affiché">
      {(['letter', 'cv'] as const).map((documentKind) => (
        <button
          key={documentKind}
          role="tab"
          aria-selected={assistant.kind === documentKind}
          className={assistant.kind === documentKind ? 'active' : ''}
          onClick={() => assistant.setKind(documentKind)}
        >
          Voir {documentKind === 'letter' ? 'la lettre' : 'le CV'}
        </button>
      ))}
    </div>
  )
}

/**
 * The displayed document: CV preview, editable text, or a placeholder.
 * @param props - Assistant state and displayed document.
 * @returns The document area.
 */
export function DocumentArea({ assistant, display }: Omit<OutputProps, 'onSave'>) {
  const { kind, cvView, busy, generation } = assistant
  const { doc, shown, saved } = display
  if (doc.phase === 'waiting') {
    return <p className="thinking">L'IA lit votre CV et l'annonce… ({formatTimer(generation.elapsedSeconds)})</p>
  }
  if (!shown) {
    return (
      <div className="placeholder">
        <p>Renseignez votre profil et une offre, choisissez votre IA, puis suivez les étapes ci-dessus.</p>
        <p className="muted-small">
          L'IA a pour consigne de ne rien inventer et de garder votre style, mais relisez toujours le résultat avant de
          l'envoyer.
        </p>
      </div>
    )
  }
  return (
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
          onChange={(event) => generation.updateDocs([kind], (current) => ({ ...current, edited: event.target.value }))}
          aria-label={DOCUMENT_LABEL[kind]}
        />
      )}
    </>
  )
}
