import type { ChatMessage } from './prompts'

/*
 * Online AI services usable with a free key, called straight from the browser:
 * there is no intermediate server, the key is only sent to the chosen service.
 * Available models are fetched from each service because they change often.
 */

export type CloudId = 'groq' | 'gemini' | 'mistral' | 'cerebras' | 'openrouter'

export interface CloudProvider {
  id: CloudId
  name: string
  tagline: string
  /** Page where the user creates a key. */
  keyUrl: string
  /** Expected start of a valid key, used to warn about pasting mistakes. */
  keyPrefix?: string
  /** Step-by-step guide shown in the interface. */
  steps: string[]
  signup: string
}

export const CLOUD_PROVIDERS: CloudProvider[] = [
  {
    id: 'groq',
    name: 'Groq',
    tagline: 'Le plus rapide (quelques secondes), modèles open source puissants.',
    keyUrl: 'https://console.groq.com/keys',
    keyPrefix: 'gsk_',
    signup: 'Inscription avec un e-mail ou un compte Google/GitHub, sans carte bancaire.',
    steps: [
      'Ouvrez console.groq.com et créez un compte gratuit.',
      'Allez dans « API Keys » puis cliquez sur « Create API Key ».',
      'Donnez-lui un nom (ex. « Job Tracker »), copiez la clé (elle commence par gsk_) et collez-la ci-dessous.',
    ],
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    tagline: 'Très bon en français, avec votre compte Google.',
    keyUrl: 'https://aistudio.google.com/apikey',
    keyPrefix: 'AIza',
    signup: 'Un compte Google suffit, sans carte bancaire.',
    steps: [
      'Ouvrez aistudio.google.com/apikey et connectez-vous avec votre compte Google.',
      'Cliquez sur « Create API key » (acceptez les conditions si elles vous sont demandées).',
      'Copiez la clé (elle commence par AIza) et collez-la ci-dessous.',
    ],
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    tagline: 'Entreprise française, modèles excellents en français.',
    keyUrl: 'https://console.mistral.ai/api-keys',
    signup: 'Compte gratuit ; une vérification par numéro de téléphone est demandée, sans carte bancaire.',
    steps: [
      'Ouvrez console.mistral.ai et créez un compte.',
      'Choisissez l’offre gratuite (« Experiment ») et validez votre numéro de téléphone.',
      'Allez dans « API Keys », créez une clé, copiez-la et collez-la ci-dessous.',
    ],
  },
  {
    id: 'cerebras',
    name: 'Cerebras',
    tagline: 'Extrêmement rapide, modèles open source.',
    keyUrl: 'https://cloud.cerebras.ai/',
    keyPrefix: 'csk-',
    signup: 'Inscription avec un e-mail ou un compte Google, sans carte bancaire.',
    steps: [
      'Ouvrez cloud.cerebras.ai et créez un compte gratuit.',
      'Dans le menu, allez dans « API Keys » et créez une clé.',
      'Copiez la clé (elle commence par csk-) et collez-la ci-dessous.',
    ],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    tagline: 'Une seule clé pour de nombreux modèles ; seuls les modèles gratuits (« :free ») sont proposés ici.',
    keyUrl: 'https://openrouter.ai/settings/keys',
    keyPrefix: 'sk-or-',
    signup: 'Inscription avec un e-mail ou un compte Google/GitHub, sans carte bancaire.',
    steps: [
      'Ouvrez openrouter.ai et créez un compte gratuit.',
      'Allez dans « Settings » puis « API Keys » et cliquez sur « Create API Key ».',
      'Copiez la clé (elle commence par sk-or-) et collez-la ci-dessous.',
    ],
  },
]

/** Maximum length of an answer, in tokens (a cover letter plus a CV fit comfortably). */
const MAX_OUTPUT_TOKENS = 4096
/** Gemini counts its internal reasoning in the output limit, so it needs a wider margin. */
const GEMINI_MAX_OUTPUT_TOKENS = 16384
/** Low temperature: faithful to the documents, little invention. */
const GENERATION_TEMPERATURE = 0.4
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta'
const GEMINI_MODEL_PAGE_SIZE = 200
const ERROR_BODY_PREVIEW_LENGTH = 200
const ERROR_DETAIL_MAX_LENGTH = 240
const SSE_DATA_PREFIX = 'data:'
const KEY_STORAGE_PREFIX = 'job-stack-tracker:key:'

/** Services with an OpenAI-compatible API: base URL and display name. */
const OPENAI_COMPATIBLE: Record<Exclude<CloudId, 'gemini'>, { baseUrl: string; name: string }> = {
  groq: { baseUrl: 'https://api.groq.com/openai/v1', name: 'Groq' },
  mistral: { baseUrl: 'https://api.mistral.ai/v1', name: 'Mistral AI' },
  cerebras: { baseUrl: 'https://api.cerebras.ai/v1', name: 'Cerebras' },
  openrouter: { baseUrl: 'https://openrouter.ai/api/v1', name: 'OpenRouter' },
}

/** Error whose message can be shown as is to the user. */
class AiError extends Error {}

/**
 * Turns an HTTP error from a service into a clear French message.
 * @param response - Failed response.
 * @param provider - Service name.
 * @returns The error to throw.
 */
async function httpError(response: Response, provider: string): Promise<AiError> {
  const body = await response.text().catch(() => '')
  let detail = ''
  try {
    const parsed = JSON.parse(body)
    detail = parsed.error?.message ?? parsed.message ?? parsed.detail ?? ''
    if (typeof detail !== 'string') detail = JSON.stringify(detail)
  } catch {
    detail = body.slice(0, ERROR_BODY_PREVIEW_LENGTH)
  }
  const suffix = detail ? ` (${detail.slice(0, ERROR_DETAIL_MAX_LENGTH)})` : ''
  if (response.status === 401 || response.status === 403) {
    return new AiError(`${provider} refuse la clé : vérifiez qu'elle est complète et toujours active.${suffix}`)
  }
  if (response.status === 429) {
    return new AiError(
      `Quota gratuit de ${provider} atteint pour le moment (limite par minute ou par jour). Réessayez un peu plus tard, ou choisissez un autre modèle ou un autre service.${suffix}`,
    )
  }
  if (response.status === 404) {
    return new AiError(
      `Ce modèle n'est pas disponible chez ${provider} avec votre clé. Choisissez-en un autre.${suffix}`,
    )
  }
  return new AiError(`Erreur ${response.status} de ${provider}${suffix}`)
}

/**
 * Calls a service and turns network and HTTP failures into readable errors.
 * @param url - Endpoint.
 * @param init - Fetch options.
 * @param provider - Service name, for messages.
 * @returns The successful response.
 * @throws AiError, or the AbortError when the user cancels.
 */
async function request(url: string, init: RequestInit, provider: string): Promise<Response> {
  let response: Response
  try {
    response = await fetch(url, init)
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error
    throw new AiError(`Impossible de joindre ${provider} : vérifiez votre connexion internet.`)
  }
  if (!response.ok) throw await httpError(response, provider)
  return response
}

/**
 * Reads a Server-Sent Events stream.
 * @param body - Response body.
 * @yields The content of each `data:` line, in order.
 */
async function* readServerSentEvents(body: NonNullable<Response['body']>): AsyncGenerator<string> {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() ?? ''
    for (const line of lines) if (line.startsWith(SSE_DATA_PREFIX)) yield line.slice(SSE_DATA_PREFIX.length).trim()
  }
  if (buffer.startsWith(SSE_DATA_PREFIX)) yield buffer.slice(SSE_DATA_PREFIX.length).trim()
}

/**
 * The response body of a streamed request.
 * @param response - Successful response.
 * @returns Its body.
 * @throws AiError if the browser returned no body.
 */
function streamOf(response: Response): NonNullable<Response['body']> {
  if (!response.body) throw new AiError('Réponse vide du service.')
  return response.body
}

/* ---------- Model list ---------- */

/**
 * Picks the first model matching the preferences, in preference order.
 * @param models - Available model ids.
 * @param preferences - Patterns, best first.
 * @returns The chosen id, the first model if none matches, or ''.
 */
function pickPreferred(models: string[], preferences: RegExp[]): string {
  return preferences.map((pattern) => models.find((model) => pattern.test(model))).find(Boolean) ?? models[0] ?? ''
}

/** Model list returned for a key. */
interface ModelList {
  models: string[]
  recommended: string
}

/**
 * Lists the Gemini text models a key can use.
 * @param key - API key.
 * @returns Model ids and the latest stable "flash" model (fast and part of the free tier).
 * @throws AiError if the key is refused.
 */
async function listGeminiModels(key: string): Promise<ModelList> {
  const response = await request(
    `${GEMINI_API_URL}/models?pageSize=${GEMINI_MODEL_PAGE_SIZE}`,
    { headers: { 'x-goog-api-key': key } },
    'Google Gemini',
  )
  const data = (await response.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] }
  const models = (data.models ?? [])
    .filter((model) => model.supportedGenerationMethods?.includes('generateContent'))
    .map((model) => model.name.replace(/^models\//, ''))
    .filter((name) => /^gemini/.test(name) && !/embed|image|tts|audio|live|robotics|computer|aqa|learnlm/i.test(name))
  // Recommended: the latest stable "flash" model (fast and part of the free tier).
  /**
   * @param name - Gemini model name, e.g. "gemini-2.5-flash".
   * @returns Its version number.
   */
  const versionOf = (name: string) => parseFloat(name.replace(/^gemini-/, ''))
  const stableFlash = models
    .filter((name) => /flash/.test(name) && !/lite|preview|exp|\d{3,}$/.test(name))
    .sort((first, second) => versionOf(second) - versionOf(first))
  return { models, recommended: stableFlash[0] ?? pickPreferred(models, [/flash/]) }
}

/**
 * Lists the free OpenRouter models, after checking the key (the model list itself is public).
 * @param key - API key.
 * @returns Free model ids and the recommended one.
 * @throws AiError if the key is refused or no free model is available.
 */
async function listOpenRouterModels(key: string): Promise<ModelList> {
  const { baseUrl, name: provider } = OPENAI_COMPATIBLE.openrouter
  const authorization = { headers: { Authorization: `Bearer ${key}` } }
  await request(`${baseUrl}/key`, authorization, provider)
  const response = await request(`${baseUrl}/models`, {}, provider)
  const data = (await response.json()) as { data?: { id: string }[] }
  const models = (data.data ?? [])
    .map((model) => model.id)
    .filter((name) => name.endsWith(':free') && !/toolcall|omni|vl:/i.test(name))
    .sort()
  if (!models.length)
    throw new AiError('OpenRouter ne propose aucun modèle gratuit pour le moment. Choisissez un autre service.')
  return {
    models,
    recommended: pickPreferred(models, [/gemma.*31b/, /nemotron-3-ultra/, /llama.*70b/, /deepseek/, /gemma/]),
  }
}

/**
 * Lists the text models of a service with an OpenAI-compatible API (Groq, Mistral, Cerebras).
 * @param id - Service.
 * @param key - API key.
 * @returns Model ids and the recommended one.
 * @throws AiError if the key is refused.
 */
async function listOpenAiCompatibleModels(
  id: Exclude<CloudId, 'gemini' | 'openrouter'>,
  key: string,
): Promise<ModelList> {
  const { baseUrl, name: provider } = OPENAI_COMPATIBLE[id]
  const authorization = { headers: { Authorization: `Bearer ${key}` } }
  const response = await request(`${baseUrl}/models`, authorization, provider)
  const data = (await response.json()) as {
    data?: { id: string; active?: boolean; capabilities?: { completion_chat?: boolean } }[]
  }
  const textModels = (data.data ?? [])
    .filter((model) => model.active !== false && model.capabilities?.completion_chat !== false)
    .map((model) => model.id)
    .filter(
      (name) =>
        !/whisper|tts|guard|safeguard|orpheus|playai|compound|embed|ocr|moderation|codestral|devstral|voxtral|pixtral|transcribe/i.test(
          name,
        ),
    )
  const models = [...new Set(textModels)].sort()
  const recommended =
    id === 'mistral'
      ? pickPreferred(models, [
          /^mistral-medium-latest$/,
          /^mistral-small-latest$/,
          /^mistral-large-latest$/,
          /latest$/,
        ])
      : pickPreferred(models, [/gpt-oss-120b/, /llama-3\.3-70b/, /llama-4/, /qwen/, /llama/])
  return { models, recommended }
}

/**
 * Lists the text models a key can use, and checks the key at the same time.
 * @param id - Service.
 * @param key - API key.
 * @returns Model ids and the recommended one.
 * @throws AiError if the key is refused or no model is available.
 */
export async function listCloudModels(id: CloudId, key: string): Promise<ModelList> {
  if (id === 'gemini') return listGeminiModels(key)
  if (id === 'openrouter') return listOpenRouterModels(key)
  return listOpenAiCompatibleModels(id, key)
}

/* ---------- Streamed generation ---------- */

/**
 * Converts chat messages to the Gemini request format.
 * @param messages - System and user messages.
 * @returns The JSON request body.
 */
function geminiRequestBody(messages: ChatMessage[]): string {
  return JSON.stringify({
    systemInstruction: {
      parts: [{ text: messages.find((message) => message.role === 'system')?.content ?? '' }],
    },
    contents: messages
      .filter((message) => message.role === 'user')
      .map((message) => ({ role: 'user', parts: [{ text: message.content }] })),
    generationConfig: { temperature: GENERATION_TEMPERATURE, maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS },
  })
}

/**
 * Generates text with Google Gemini, streaming it as it is written.
 * @param key - API key.
 * @param model - Model id.
 * @param messages - System and user messages.
 * @param onText - Called with each new piece of text.
 * @param signal - Cancels the request.
 * @returns `truncated` is true when the answer hit the length limit.
 * @throws AiError on refusal, quota, blocked answer or network failure.
 */
async function generateWithGemini(
  key: string,
  model: string,
  messages: ChatMessage[],
  onText: (text: string) => void,
  signal: AbortSignal,
): Promise<{ truncated: boolean }> {
  let truncated = false
  const response = await request(
    `${GEMINI_API_URL}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
    {
      method: 'POST',
      signal,
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: geminiRequestBody(messages),
    },
    'Google Gemini',
  )
  for await (const data of readServerSentEvents(streamOf(response))) {
    const chunk = JSON.parse(data) as {
      error?: { message: string }
      candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[]
    }
    if (chunk.error) throw new AiError(`Google Gemini : ${chunk.error.message}`)
    const candidate = chunk.candidates?.[0]
    for (const part of candidate?.content?.parts ?? []) if (part.text && !part.thought) onText(part.text)
    if (candidate?.finishReason === 'MAX_TOKENS') truncated = true
    if (candidate?.finishReason === 'SAFETY') {
      throw new AiError(
        'Google Gemini a bloqué la réponse (filtre de sécurité). Reformulez ou essayez un autre service.',
      )
    }
  }
  return { truncated }
}

/**
 * Generates text with an OpenAI-compatible service, streaming it as it is written.
 * @param id - Service.
 * @param key - API key.
 * @param model - Model id.
 * @param messages - System and user messages.
 * @param onText - Called with each new piece of text.
 * @param signal - Cancels the request.
 * @returns `truncated` is true when the answer hit the length limit.
 * @throws AiError on refusal, quota or network failure.
 */
async function generateWithOpenAiCompatible(
  id: Exclude<CloudId, 'gemini'>,
  key: string,
  model: string,
  messages: ChatMessage[],
  onText: (text: string) => void,
  signal: AbortSignal,
): Promise<{ truncated: boolean }> {
  let truncated = false
  const { baseUrl, name: provider } = OPENAI_COMPATIBLE[id]
  const response = await request(
    `${baseUrl}/chat/completions`,
    {
      method: 'POST',
      signal,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages,
        stream: true,
        temperature: GENERATION_TEMPERATURE,
        max_tokens: MAX_OUTPUT_TOKENS,
      }),
    },
    provider,
  )
  for await (const data of readServerSentEvents(streamOf(response))) {
    if (data === '[DONE]') break
    const chunk = JSON.parse(data) as {
      error?: { message: string }
      choices?: { delta?: { content?: string | null }; finish_reason?: string | null }[]
    }
    if (chunk.error) throw new AiError(`${provider} : ${chunk.error.message}`)
    const choice = chunk.choices?.[0]
    if (choice?.delta?.content) onText(choice.delta.content)
    if (choice?.finish_reason === 'length') truncated = true
  }
  return { truncated }
}

/**
 * Generates text with a service, streaming it as it is written.
 * @param id - Service.
 * @param key - API key.
 * @param model - Model id.
 * @param messages - System and user messages.
 * @param onText - Called with each new piece of text.
 * @param signal - Cancels the request.
 * @returns `truncated` is true when the answer hit the length limit.
 * @throws AiError on refusal, quota, blocked answer or network failure.
 */
export async function generateInCloud(
  id: CloudId,
  key: string,
  model: string,
  messages: ChatMessage[],
  onText: (text: string) => void,
  signal: AbortSignal,
): Promise<{ truncated: boolean }> {
  if (id === 'gemini') return generateWithGemini(key, model, messages, onText, signal)
  return generateWithOpenAiCompatible(id, key, model, messages, onText, signal)
}

/* ---------- API keys ---------- */

/**
 * @param id - Service.
 * @returns The storage key holding this service's API key.
 */
const keyStorageName = (id: CloudId): string => `${KEY_STORAGE_PREFIX}${id}`

/**
 * Reads the API key of a service, kept on this device (localStorage) or for this tab only (sessionStorage).
 * @param id - Service.
 * @returns The key ('' if none) and whether it is remembered on the device.
 */
export function loadKey(id: CloudId): { key: string; remember: boolean } {
  const remembered = localStorage.getItem(keyStorageName(id))
  if (remembered) return { key: remembered, remember: true }
  return { key: sessionStorage.getItem(keyStorageName(id)) ?? '', remember: false }
}

/**
 * Saves or deletes the API key of a service.
 * @param id - Service.
 * @param key - Key to save; empty deletes it.
 * @param remember - True to keep it after the tab is closed.
 */
export function saveKey(id: CloudId, key: string, remember: boolean): void {
  localStorage.removeItem(keyStorageName(id))
  sessionStorage.removeItem(keyStorageName(id))
  if (!key) return
  const storage = remember ? localStorage : sessionStorage
  storage.setItem(keyStorageName(id), key)
}
