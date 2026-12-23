/* AI assistant profile and preferences (stored in this browser), and parsing of the model's answer. */
import type { CloudId } from './ai/cloud'
import type { DocKind } from './ai/prompts'

export type { DocKind }

export interface Profile {
  cvText: string
  cvFileName: string
  /** Template cover letter written by the user. */
  template: string
}

/** 'chat': copy-paste with the user's own chat website; otherwise a service called with a free key. */
export type EngineId = 'chat' | CloudId

export interface EngineSettings {
  engine: EngineId
  chatSite: ChatSiteId
  cloudModel: Partial<Record<CloudId, string>>
}

/**
 * Chat websites offered in copy-paste mode (any other works with "Copier seulement").
 * `prefill` opens the site with the request already typed, for sites that accept a `q` parameter.
 * The request is always copied to the clipboard too, in case the site ignores the parameter.
 */
export const CHAT_SITES = [
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/', prefill: 'https://chatgpt.com/?q=' },
  { id: 'claude', name: 'Claude', url: 'https://claude.ai/new', prefill: 'https://claude.ai/new?q=' },
  { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com/app', prefill: '' },
  { id: 'lechat', name: 'Le Chat (Mistral)', url: 'https://chat.mistral.ai/chat', prefill: '' },
  { id: 'copilot', name: 'Microsoft Copilot', url: 'https://copilot.microsoft.com/', prefill: '' },
  { id: 'deepseek', name: 'DeepSeek', url: 'https://chat.deepseek.com/', prefill: '' },
  {
    id: 'perplexity',
    name: 'Perplexity',
    url: 'https://www.perplexity.ai/',
    prefill: 'https://www.perplexity.ai/search?q=',
  },
] as const

export type ChatSite = (typeof CHAT_SITES)[number]
type ChatSiteId = ChatSite['id']

/** Longer URLs are commonly refused by servers (16 KB limit, encoding included): the site then opens empty. */
export const MAX_PREFILL_URL = 14000

const PROFILE_KEY = 'job-stack-tracker:profile'
const ENGINE_KEY = 'job-stack-tracker:engine'
const ENGINE_IDS: readonly EngineId[] = ['chat', 'groq', 'gemini', 'mistral', 'cerebras', 'openrouter']
const DEFAULT_ENGINE_SETTINGS: EngineSettings = { engine: 'chat', chatSite: 'chatgpt', cloudModel: {} }

/**
 * Builds the address to open for a chat website.
 * @param site - Chat website.
 * @param prompt - Request text.
 * @returns The URL, and whether the request is included in it.
 */
export function chatUrl(site: ChatSite, prompt: string): { url: string; prefilled: boolean } {
  if (site.prefill) {
    const url = site.prefill + encodeURIComponent(prompt)
    if (url.length <= MAX_PREFILL_URL) return { url, prefilled: true }
  }
  return { url: site.url, prefilled: false }
}

/**
 * Reads the AI assistant profile.
 * @returns Saved CV text, CV file name and template letter, or empty values.
 */
export function loadProfile(): Profile {
  try {
    const stored = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? '{}')
    return {
      cvText: typeof stored.cvText === 'string' ? stored.cvText : '',
      cvFileName: typeof stored.cvFileName === 'string' ? stored.cvFileName : '',
      template: typeof stored.template === 'string' ? stored.template : '',
    }
  } catch {
    return { cvText: '', cvFileName: '', template: '' }
  }
}

/**
 * Saves the AI assistant profile.
 * @param profile - CV and template letter.
 */
export function saveProfile(profile: Profile): void {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
}

/**
 * Reads the chosen AI engine.
 * @returns Saved settings, with unknown values replaced by defaults.
 */
export function loadEngineSettings(): EngineSettings {
  try {
    const stored = JSON.parse(localStorage.getItem(ENGINE_KEY) ?? '{}')
    const engine = ENGINE_IDS.includes(stored.engine) ? stored.engine : DEFAULT_ENGINE_SETTINGS.engine
    const chatSite = CHAT_SITES.some((site) => site.id === stored.chatSite)
      ? stored.chatSite
      : DEFAULT_ENGINE_SETTINGS.chatSite
    return { engine, chatSite, cloudModel: stored.cloudModel ?? {} }
  } catch {
    return DEFAULT_ENGINE_SETTINGS
  }
}

/**
 * Saves the chosen AI engine.
 * @param settings - Engine, chat website and model per service.
 */
export function saveEngineSettings(settings: EngineSettings): void {
  localStorage.setItem(ENGINE_KEY, JSON.stringify(settings))
}

const OUTPUT_TAG: Record<DocKind, string> = { letter: 'lettre', cv: 'cv' }
const NOTES_OPEN_TAG = '<notes>'

/**
 * Splits the model's answer (<lettre>|<cv> … </…> then <notes> … </notes>), including while it streams
 * (half-written tags are hidden).
 * @param raw - Answer text so far.
 * @param kind - Document to extract.
 * @returns The document body and the list of notes.
 */
export function parseOutput(raw: string, kind: DocKind): { body: string; notes: string[] } {
  const tag = OUTPUT_TAG[kind]
  const openIndex = raw.indexOf(`<${tag}>`)
  const closeIndex = raw.indexOf(`</${tag}>`)
  let body: string
  const hasOtherDocument = Object.values(OUTPUT_TAG).some(
    (otherTag) => otherTag !== tag && raw.includes(`<${otherTag}>`),
  )
  if (openIndex === -1) {
    // No tag yet: a tag being written, an answer holding only the other document ("both" request,
    // this one not written yet), or a model that forgot the tags.
    body =
      hasOtherDocument ||
      raw
        .replace(/^\s*```[a-z]*\s*/i, '')
        .trimStart()
        .startsWith('<')
        ? ''
        : raw.replace(/<notes>[\s\S]*$/, '')
  } else {
    body = raw.slice(openIndex + `<${tag}>`.length, closeIndex === -1 ? undefined : closeIndex)
  }
  if (closeIndex === -1) body = body.replace(/<\/?[a-z]*$/i, '')
  // Some models wrap the answer in Markdown code fences.
  body = body.replace(/^\s*```[a-z]*\n?/i, '').replace(/\n?```\s*$/, '')

  const notesOpen = raw.indexOf(NOTES_OPEN_TAG)
  const notesRaw =
    notesOpen === -1
      ? ''
      : raw
          .slice(notesOpen + NOTES_OPEN_TAG.length)
          .replace(/<\/notes>[\s\S]*$/, '')
          .replace(/<\/?[a-z]*$/i, '')
  const notes = notesRaw
    .split('\n')
    .map((line) => line.replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean)
  return { body: body.trim(), notes }
}
