import { useEffect, useState } from 'react'
import { CLOUD_PROVIDERS, loadKey } from './ai/cloud'
import { buildMessages, missingInputs, type AiOptions, type GenTarget } from './ai/prompts'
import {
  loadEngineSettings,
  loadProfile,
  parseOutput,
  saveEngineSettings,
  saveProfile,
  type DocKind,
  type EngineSettings,
  type Profile,
} from './assistant'
import type { Application } from './types'
import { useGeneration, type Notice } from './useGeneration'

const EMPTY_JOB = { company: '', position: '', description: '' }
const DEFAULT_OPTIONS: AiOptions = { tone: 'formel', language: 'fr', instructions: '' }

/**
 * @param target - Requested generation.
 * @returns The documents it produces.
 */
export const documentsOf = (target: GenTarget): DocKind[] => (target === 'both' ? ['letter', 'cv'] : [target])

/**
 * Profile (CV, template letter) and engine choice, saved on every change.
 * @returns Both values and their setters.
 */
function useSavedSettings() {
  const [profile, setProfile] = useState<Profile>(loadProfile)
  const [engine, setEngine] = useState<EngineSettings>(loadEngineSettings)
  useEffect(() => saveProfile(profile), [profile])
  useEffect(() => saveEngineSettings(engine), [engine])
  return { profile, setProfile, engine, setEngine }
}

/**
 * Offer typed by hand, writing options and requested documents.
 * @returns The values and their setters.
 */
function useRequestOptions() {
  const [manualJob, setManualJob] = useState(EMPTY_JOB)
  const [options, setOptions] = useState<AiOptions>(DEFAULT_OPTIONS)
  const [target, setTarget] = useState<GenTarget>('letter')
  return { manualJob, setManualJob, options, setOptions, target, setTarget }
}

/**
 * Displayed document, CV view mode and message.
 * @returns The values and their setters.
 */
function useDisplay() {
  const [kind, setKind] = useState<DocKind>('letter')
  const [cvView, setCvView] = useState<'preview' | 'edit'>('preview')
  const [notice, setNotice] = useState<Notice>(null)
  /** Forces a render when a key changes (keys are stored outside React). */
  const [, setKeyVersion] = useState(0)
  /** Shows a new "Il manque…" hint after a key was typed or cleared. */
  const refreshKey = () => {
    setKeyVersion((version) => version + 1)
  }
  return { kind, setKind, cvView, setCvView, notice, setNotice, refreshKey }
}

/**
 * State of the AI assistant page: inputs, engine, generated documents and what is displayed.
 * @param apps - All applications.
 * @param selectedId - Application chosen as the offer, or null for an offer typed by hand.
 * @returns The state, the setters and the values derived from them.
 */
export function useAssistant(apps: Application[], selectedId: string | null) {
  const settings = useSavedSettings()
  const request = useRequestOptions()
  const display = useDisplay()
  const generation = useGeneration()
  const app = apps.find((application) => application.id === selectedId) ?? null
  const job = app
    ? {
        company: app.company,
        position: app.position,
        location: app.location,
        contract: app.contract,
        description: app.description,
      }
    : { ...request.manualJob }
  const { engine, profile } = settings
  const cloud =
    engine.engine === 'chat' ? null : (CLOUD_PROVIDERS.find((provider) => provider.id === engine.engine) ?? null)
  const missing = missingInputs({ kind: request.target, cv: profile.cvText, template: profile.template, job })
  if (cloud && !loadKey(cloud.id).key) missing.push(`votre clé ${cloud.name} (étape 3)`)
  /** @returns The messages for the current profile, offer and options. */
  const messages = () =>
    buildMessages(
      { kind: request.target, cv: profile.cvText, template: profile.template, job, options: request.options },
      new Date().toLocaleDateString('fr-FR'),
    )
  return {
    ...settings,
    ...request,
    ...display,
    generation,
    app,
    job,
    cloud,
    missing,
    messages,
    busy: generation.running !== null,
  }
}

export type Assistant = ReturnType<typeof useAssistant>

/**
 * What the output panel shows for the displayed document.
 * @param assistant - Assistant state.
 * @returns The document state, its notes, the text to save and the text shown (the saved version when idle).
 */
export function displayedDocument(assistant: Assistant) {
  const { kind, app } = assistant
  const doc = assistant.generation.docs[kind]
  const { body, notes } = parseOutput(doc.raw, kind)
  const output = doc.edited ?? body
  const saved = app ? (kind === 'cv' ? app.tailoredCv : app.coverLetter) : ''
  return { doc, notes, output, saved, shown: output || (doc.phase === 'idle' ? saved : '') }
}

export type DisplayedDocument = ReturnType<typeof displayedDocument>
