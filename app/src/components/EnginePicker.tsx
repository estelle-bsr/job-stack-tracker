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

const ENGINE_CARDS: { id: EngineId; icon: string; title: string; badges: string[] }[] = [
  { id: 'chat', icon: '💬', title: 'Mon IA habituelle (ChatGPT, Claude…)', badges: ['Sans clé', 'Copier-coller'] },
  { id: 'groq', icon: '⚡', title: 'Groq', badges: ['Clé gratuite', 'Automatique'] },
  { id: 'gemini', icon: '✦', title: 'Google Gemini', badges: ['Clé gratuite', 'Automatique'] },
  { id: 'mistral', icon: '🇫🇷', title: 'Mistral AI', badges: ['Clé gratuite', 'Automatique'] },
  { id: 'cerebras', icon: '🚀', title: 'Cerebras', badges: ['Clé gratuite', 'Automatique'] },
  { id: 'openrouter', icon: '🔀', title: 'OpenRouter', badges: ['Clé gratuite', 'Nombreux modèles'] },
]

/**
 * Step 3 of the assistant: choice of the AI engine, with explanations.
 * @param props - Current settings and change handlers.
 * @returns The engine panel.
 */
export function EnginePicker({ value, onChange, disabled, onKeyChange }: Props) {
  return (
    <section className="panel">
      <h3>3 · Quelle IA utiliser ?</h3>

      <details className="explain">
        <summary>Pourquoi ce choix ? Lequel prendre ?</summary>
        <p>
          Ce site est gratuit : il n'a <strong>pas de serveur</strong> et ne paie aucune IA. Il prépare tout le travail
          (la demande à l'IA, avec ton CV, ta lettre modèle, l'annonce et des consignes précises : ne rien inventer,
          garder ton style…) et te laisse choisir quelle IA l'exécute.
        </p>
        <p>
          <strong>💬 Ton IA habituelle</strong> (ChatGPT, Claude, Gemini, Le Chat, Copilot, DeepSeek, Perplexity… ou
          n'importe quelle autre) — le plus simple : rien à configurer, ça marche avec ton compte, gratuit ou payant. Tu
          cliques sur « Copier et ouvrir », tu colles la demande dans ton IA (Ctrl+V), puis tu recopies sa réponse ici.
          L'appli la met en forme (lettre, CV, points à vérifier).
        </p>
        <p>
          <strong>⚡ Automatique avec une clé gratuite</strong> — Groq, Google Gemini, Mistral, Cerebras ou OpenRouter :
          la lettre s'écrit directement ici, en quelques secondes, sans copier-coller. Il faut une fois créer un compte
          gratuit chez eux et coller ici une <em>clé d'API</em> (un code personnel qui autorise ce site à utiliser ton
          quota gratuit). Les quotas gratuits sont limités (demandes par minute et par jour). Claude, ChatGPT et
          Perplexity n'offrent pas de clé gratuite : utilise-les en copier-coller.
        </p>
        <p className="muted-small">
          Dans les deux cas, ton CV et l'annonce sont envoyés à l'IA choisie : consulte ses conditions (les offres
          gratuites peuvent servir à améliorer les modèles). Tu peux retirer ton adresse et ton téléphone du CV avant.
        </p>
      </details>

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

      {value.engine === 'chat' ? (
        <p className="muted-small">
          Rien à configurer. Remplis ton profil et l'offre, puis utilise les boutons à droite : <strong>1.</strong>{' '}
          copier la demande et ouvrir ton IA, <strong>2.</strong> coller sa réponse.
        </p>
      ) : (
        <CloudSettings
          key={value.engine}
          id={value.engine}
          value={value}
          onChange={onChange}
          disabled={disabled}
          onKeyChange={onKeyChange}
        />
      )}
    </section>
  )
}

/**
 * Key, model and guide for one online service.
 * @param props - Service id, settings and change handlers.
 * @returns The settings block.
 */
function CloudSettings({ id, value, onChange, disabled, onKeyChange }: Props & { id: CloudId }) {
  const provider = CLOUD_PROVIDERS.find((candidate) => candidate.id === id) as CloudProvider
  const [{ key, remember }, setKeyState] = useState(() => loadKey(id))
  const [keyVisible, setKeyVisible] = useState(false)
  const [models, setModels] = useState<string[] | null>(null)
  const [status, setStatus] = useState<{ kind: 'ok' | 'error' | 'busy'; text: string } | null>(null)
  const model = value.cloudModel[id] ?? ''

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
      if (!result.models.includes(model))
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

  const prefixWarning = provider.keyPrefix && key.trim() && !key.trim().startsWith(provider.keyPrefix)

  return (
    <div className="engine-settings">
      <p className="muted-small">
        <strong>{provider.name}</strong> : {provider.tagline} {provider.signup}
      </p>

      <details className="explain" open={!key}>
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

      <label className="field">
        Ta clé {provider.name}
        <span className="key-row">
          <input
            type={keyVisible ? 'text' : 'password'}
            value={key}
            placeholder={provider.keyPrefix ? `${provider.keyPrefix}…` : 'Colle ta clé ici'}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => updateKey(event.target.value)}
            onBlur={() => void verify()}
            disabled={disabled}
          />
          <button
            className="btn ghost"
            type="button"
            onClick={() => setKeyVisible(!keyVisible)}
            aria-label={keyVisible ? 'Masquer la clé' : 'Afficher la clé'}
          >
            {keyVisible ? '🙈' : '👁'}
          </button>
          <button className="btn" type="button" onClick={() => void verify()} disabled={!key.trim() || disabled}>
            Vérifier
          </button>
        </span>
      </label>
      {prefixWarning && (
        <p className="hint warn-text">
          Cette clé ne commence pas par « {provider.keyPrefix} » : vérifie que tu as copié la bonne.
        </p>
      )}
      {status && (
        <p className={status.kind === 'error' ? 'alert' : status.kind === 'ok' ? 'ok-line' : 'hint'}>{status.text}</p>
      )}

      <label className="check-line">
        <input type="checkbox" checked={remember} onChange={(event) => updateKey(key, event.target.checked)} />
        Retenir la clé sur cet appareil{' '}
        <span className="muted-small">
          (à éviter sur un ordinateur partagé ; sinon elle est oubliée à la fermeture de l'onglet)
        </span>
      </label>

      {models && (
        <label className="field">
          Modèle
          <select
            value={model}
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
            Le modèle recommandé est présélectionné. Si le quota d'un modèle est épuisé, essaie-en un autre.
          </span>
        </label>
      )}

      <p className="muted-small">
        🔒 Ta clé reste dans ton navigateur et n'est envoyée qu'à {provider.name}, directement : ce site n'a pas de
        serveur et ne la voit jamais. Tu peux la supprimer à tout moment sur la page des clés {provider.name}.
      </p>
    </div>
  )
}
