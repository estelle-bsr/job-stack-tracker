import { useEffect, useState } from 'react'
import { CLOUD_PROVIDERS, listCloudModels, loadKey, saveKey, type CloudId, type CloudProvider } from '../lib/ai/cloud'
import type { EngineId, EngineSettings } from '../lib/assistant'

interface Props {
  value: EngineSettings
  onChange: (settings: EngineSettings) => void
  disabled: boolean
  /** Tells the parent a key was typed or cleared (to refresh the "Il manque…" hint). */
  onKeyChange?: () => void
}

type CloudProps = Props & { id: CloudId }
type KeyStatus = { kind: 'ok' | 'error' | 'busy'; text: string } | null

const ENGINE_CARDS: { id: EngineId; icon: string; title: string; badges: string[] }[] = [
  { id: 'chat', icon: '💬', title: 'Mon IA habituelle (ChatGPT, Claude…)', badges: ['Sans clé', 'Copier-coller'] },
  { id: 'groq', icon: '⚡', title: 'Groq', badges: ['Clé gratuite', 'Automatique'] },
  { id: 'gemini', icon: '✦', title: 'Google Gemini', badges: ['Clé gratuite', 'Automatique'] },
  { id: 'mistral', icon: '🇫🇷', title: 'Mistral AI', badges: ['Clé gratuite', 'Automatique'] },
  { id: 'cerebras', icon: '🚀', title: 'Cerebras', badges: ['Clé gratuite', 'Automatique'] },
  { id: 'openrouter', icon: '🔀', title: 'OpenRouter', badges: ['Clé gratuite', 'Nombreux modèles'] },
]

/**
 * Explains the two ways of using an AI, and what is sent.
 * @returns The folded explanation.
 */
function EngineExplanation() {
  return (
    <details className="explain">
      <summary>Pourquoi ce choix ? Lequel prendre ?</summary>
      <p>
        Ce site est gratuit : il n'a <strong>pas de serveur</strong> et ne paie aucune IA. Il prépare tout le travail
        (la demande à l'IA, avec votre CV, votre lettre modèle, l'annonce et des consignes précises : ne rien inventer,
        garder votre style…) et vous laisse choisir quelle IA l'exécute.
      </p>
      <p>
        <strong>💬 Votre IA habituelle</strong> (ChatGPT, Claude, Gemini, Le Chat, Copilot, DeepSeek, Perplexity… ou
        n'importe quelle autre) — le plus simple : rien à configurer, cela fonctionne avec votre compte, gratuit ou
        payant. Vous cliquez sur « Copier et ouvrir », vous collez la demande dans votre IA (Ctrl+V), puis vous recopiez
        sa réponse ici. L'application la met en forme (lettre, CV, points à vérifier).
      </p>
      <p>
        <strong>⚡ Automatique avec une clé gratuite</strong> — Groq, Google Gemini, Mistral, Cerebras ou OpenRouter :
        la lettre s'écrit directement ici, en quelques secondes, sans copier-coller. Il faut une fois créer un compte
        gratuit chez eux et coller ici une <em>clé d'API</em> (un code personnel qui autorise ce site à utiliser votre
        quota gratuit). Les quotas gratuits sont limités (demandes par minute et par jour). Claude, ChatGPT et
        Perplexity n'offrent pas de clé gratuite : utilisez-les en copier-coller.
      </p>
      <p className="muted-small">
        Dans les deux cas, votre CV et l'annonce sont envoyés à l'IA choisie : consultez ses conditions (les offres
        gratuites peuvent servir à améliorer les modèles). Vous pouvez retirer votre adresse et votre téléphone du CV
        avant.
      </p>
    </details>
  )
}

/**
 * One button per engine; the chosen one is highlighted.
 * @param props - Current settings and change handler.
 * @returns The radio group.
 */
function EngineCards({ value, onChange, disabled }: Omit<Props, 'onKeyChange'>) {
  return (
    <div className="engine-cards" role="radiogroup" aria-label="IA utilisée">
      {ENGINE_CARDS.map((card) => (
        <button
          key={card.id}
          role="radio"
          aria-checked={value.engine === card.id}
          className={`engine-card ${value.engine === card.id ? 'active' : ''}`}
          onClick={() => onChange({ ...value, engine: card.id })}
          disabled={disabled}
        >
          <span className="engine-icon">{card.icon}</span>
          <span className="engine-title">{card.title}</span>
          <span className="engine-badges">
            {card.badges.map((badge) => (
              <span key={badge} className="tag muted">
                {badge}
              </span>
            ))}
          </span>
        </button>
      ))}
    </div>
  )
}

/**
 * Step 3 of the assistant: choice of the AI engine, with explanations.
 * @param props - Current settings and change handlers.
 * @returns The engine panel.
 */
export function EnginePicker(props: Props) {
  const { value } = props
  return (
    <section className="panel">
      <h3>3 · Quelle IA utiliser ?</h3>
      <EngineExplanation />
      <EngineCards value={value} onChange={props.onChange} disabled={props.disabled} />
      {value.engine === 'chat' ? (
        <p className="muted-small">
          Rien à configurer. Remplissez votre profil et l'offre, puis utilisez les boutons à droite :{' '}
          <strong>1.</strong> copier la demande et ouvrir votre IA, <strong>2.</strong> coller sa réponse.
        </p>
      ) : (
        <CloudSettings key={value.engine} id={value.engine} {...props} />
      )}
    </section>
  )
}

/**
 * Holds the key of a service, checks it and loads its models.
 * @param props - Service id, settings and change handlers.
 * @returns The key, its check status, the models, and the actions.
 */
function useCloudKey({ id, value, onChange, onKeyChange }: CloudProps) {
  const [{ key, remember }, setKeyState] = useState(() => loadKey(id))
  const [models, setModels] = useState<string[] | null>(null)
  const [status, setStatus] = useState<KeyStatus>(null)

  /**
   * Checks the key by listing its models, and selects the recommended model if needed.
   * @param keyToCheck - Key to check (defaults to the typed key).
   * @param silent - True to skip the "checking…" message.
   */
  const verify = async (keyToCheck = key, silent = false) => {
    if (!keyToCheck.trim()) return
    if (!silent) setStatus({ kind: 'busy', text: 'Vérification de la clé…' })
    try {
      const result = await listCloudModels(id, keyToCheck.trim())
      setModels(result.models)
      if (!result.models.includes(value.cloudModel[id] ?? ''))
        onChange({ ...value, cloudModel: { ...value.cloudModel, [id]: result.recommended } })
      setStatus({ kind: 'ok', text: `✓ Clé valide — ${result.models.length} modèle(s) disponible(s).` })
    } catch (error) {
      setModels(null)
      setStatus({ kind: 'error', text: (error as Error).message })
    }
  }

  // A key is already saved: fetch its models straight away.
  useEffect(() => {
    const savedKey = loadKey(id).key
    // verify() only updates state after the network answer (asynchronous).
    // oxlint-disable-next-line react/set-state-in-effect
    if (savedKey) void verify(savedKey, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  /**
   * Saves a new key or the "remember" choice, and resets the check.
   * @param newKey - Key typed by the user.
   * @param rememberKey - True to keep it on this device.
   */
  const updateKey = (newKey: string, rememberKey = remember) => {
    setKeyState({ key: newKey, remember: rememberKey })
    saveKey(id, newKey.trim(), rememberKey)
    onKeyChange?.()
    setModels(null)
    setStatus(null)
  }

  return { key, remember, models, status, verify, updateKey }
}

/**
 * Step-by-step guide to create a free key.
 * @param props - The service, and whether a key is already typed.
 * @param props.provider - Service.
 * @param props.open - True to show the guide unfolded.
 * @returns The folded guide.
 */
function KeyGuide({ provider, open }: { provider: CloudProvider; open: boolean }) {
  return (
    <details className="explain" open={open}>
      <summary>Comment obtenir ma clé gratuite {provider.name} ?</summary>
      <ol>
        {provider.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <a className="btn tiny" href={provider.keyUrl} target="_blank" rel="noreferrer">
        Ouvrir la page des clés {provider.name} ↗
      </a>
    </details>
  )
}

/**
 * Warns about a key that does not look right, and shows the check result.
 * @param props - The service and its key state.
 * @param props.provider - Service.
 * @param props.cloudKey - Key state, from useCloudKey.
 * @returns The messages.
 */
function KeyFeedback({ provider, cloudKey }: { provider: CloudProvider; cloudKey: ReturnType<typeof useCloudKey> }) {
  const { key, status } = cloudKey
  const prefixWarning = provider.keyPrefix && key.trim() && !key.trim().startsWith(provider.keyPrefix)
  return (
    <>
      {prefixWarning && (
        <p className="hint warn-text">
          Cette clé ne commence pas par « {provider.keyPrefix} » : vérifiez que vous avez copié la bonne.
        </p>
      )}
      {status && (
        <p className={status.kind === 'error' ? 'alert' : status.kind === 'ok' ? 'ok-line' : 'hint'}>{status.text}</p>
      )}
    </>
  )
}

/**
 * Button that shows or hides the typed key.
 * @param props - Current visibility and toggle action.
 * @param props.visible - True if the key is shown.
 * @param props.onToggle - Shows or hides it.
 * @returns The button.
 */
function VisibilityToggle({ visible, onToggle }: { visible: boolean; onToggle: () => void }) {
  return (
    <button
      className="btn ghost"
      type="button"
      onClick={onToggle}
      aria-label={visible ? 'Masquer la clé' : 'Afficher la clé'}
    >
      {visible ? '🙈' : '👁'}
    </button>
  )
}

/**
 * Key input, with show/hide and check buttons, and the check result.
 * @param props - The service, its key state and whether inputs are disabled.
 * @param props.provider - Service.
 * @param props.cloudKey - Key state and actions, from useCloudKey.
 * @param props.disabled - True while a generation runs.
 * @returns The key field.
 */
function KeyField({
  provider,
  cloudKey,
  disabled,
}: {
  provider: CloudProvider
  cloudKey: ReturnType<typeof useCloudKey>
  disabled: boolean
}) {
  const [keyVisible, setKeyVisible] = useState(false)
  const { key, verify, updateKey } = cloudKey
  return (
    <>
      <label className="field">
        Votre clé {provider.name}
        <span className="key-row">
          <input
            type={keyVisible ? 'text' : 'password'}
            value={key}
            placeholder={provider.keyPrefix ? `${provider.keyPrefix}…` : 'Collez votre clé ici'}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => updateKey(event.target.value)}
            onBlur={() => void verify()}
            disabled={disabled}
          />
          <VisibilityToggle visible={keyVisible} onToggle={() => setKeyVisible(!keyVisible)} />
          <button className="btn" type="button" onClick={() => void verify()} disabled={!key.trim() || disabled}>
            Vérifier
          </button>
        </span>
      </label>
      <KeyFeedback provider={provider} cloudKey={cloudKey} />
    </>
  )
}

/**
 * Model menu, shown once the key is checked.
 * @param props - Service id, available models and settings.
 * @param props.models - Available model ids.
 * @returns The model field.
 */
function ModelField({ id, value, onChange, disabled, models }: CloudProps & { models: string[] }) {
  return (
    <label className="field">
      Modèle
      <select
        value={value.cloudModel[id] ?? ''}
        onChange={(event) => onChange({ ...value, cloudModel: { ...value.cloudModel, [id]: event.target.value } })}
        disabled={disabled}
      >
        {models.map((modelId) => (
          <option key={modelId} value={modelId}>
            {modelId}
          </option>
        ))}
      </select>
      <span className="hint">
        Le modèle recommandé est présélectionné. Si le quota d'un modèle est épuisé, essayez-en un autre.
      </span>
    </label>
  )
}

/**
 * Key, model and guide for one online service.
 * @param props - Service id, settings and change handlers.
 * @returns The settings block.
 */
function CloudSettings(props: CloudProps) {
  const provider = CLOUD_PROVIDERS.find((candidate) => candidate.id === props.id) as CloudProvider
  const cloudKey = useCloudKey(props)
  const { key, remember, models, updateKey } = cloudKey
  return (
    <div className="engine-settings">
      <p className="muted-small">
        <strong>{provider.name}</strong> : {provider.tagline} {provider.signup}
      </p>
      <KeyGuide provider={provider} open={!key} />
      <KeyField provider={provider} cloudKey={cloudKey} disabled={props.disabled} />
      <label className="check-line">
        <input type="checkbox" checked={remember} onChange={(event) => updateKey(key, event.target.checked)} />
        Retenir la clé sur cet appareil{' '}
        <span className="muted-small">
          (à éviter sur un ordinateur partagé ; sinon elle est oubliée à la fermeture de l'onglet)
        </span>
      </label>
      {models && <ModelField {...props} models={models} />}
      <p className="muted-small">
        🔒 Votre clé reste dans votre navigateur et n'est envoyée qu'à {provider.name}, directement : ce site n'a pas de
        serveur et ne la voit jamais. Vous pouvez la supprimer à tout moment sur la page des clés {provider.name}.
      </p>
    </div>
  )
}
