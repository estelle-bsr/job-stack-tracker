import { useCallback, useEffect, useRef, useState } from 'react'
import { generateInCloud, loadKey, type CloudProvider } from './ai/cloud'
import type { ChatMessage } from './ai/prompts'
import { parseOutput, type DocKind } from './assistant'

type Phase = 'idle' | 'waiting' | 'streaming' | 'done' | 'error'

export interface DocState {
  /** Raw answer of the model. */
  raw: string
  /** Text edited by the user, or null if untouched. */
  edited: string | null
  phase: Phase
}

/** Message shown under the buttons of the assistant. */
export type Notice = { kind: 'error' | 'info'; text: string } | null

/** What to generate, and with which service. */
export interface GenerationRequest {
  cloud: CloudProvider
  model: string | undefined
  messages: ChatMessage[]
  kinds: DocKind[]
}

const EMPTY_DOC: DocState = { raw: '', edited: null, phase: 'idle' }
const MILLISECONDS_PER_SECOND = 1000
const SECONDS_PER_MINUTE = 60
const TIMER_INTERVAL_MS = 1000

/**
 * @param seconds - Elapsed time.
 * @returns "m:ss".
 */
export const formatTimer = (seconds: number): string =>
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
 * @param phase - Generation phase.
 * @returns True while the model is working.
 */
const isRunning = (phase: Phase): boolean => phase === 'waiting' || phase === 'streaming'

/**
 * @param docs - State of both documents.
 * @param kind - Letter or CV.
 * @returns Its current text (edited or generated).
 */
export const documentText = (docs: Record<DocKind, DocState>, kind: DocKind): string =>
  docs[kind].edited ?? parseOutput(docs[kind].raw, kind).body

/**
 * Counts the seconds since the last restart, every second while running.
 * @param running - True while a generation runs.
 * @returns Seconds shown, a restart function and the exact seconds since the restart.
 */
function useTimer(running: boolean) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const startedAt = useRef(0)
  /** @returns Whole seconds since the restart. */
  const secondsSinceStart = useCallback(
    () => Math.round((Date.now() - startedAt.current) / MILLISECONDS_PER_SECOND),
    [],
  )
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setElapsedSeconds(secondsSinceStart()), TIMER_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [running, secondsSinceStart])
  /** Starts counting from zero. */
  const restart = useCallback(() => {
    startedAt.current = Date.now()
    setElapsedSeconds(0)
  }, [])
  return { elapsedSeconds, restart, secondsSinceStart }
}

/**
 * Message shown once the generation succeeded.
 * @param truncated - True if the answer hit the length limit.
 * @param seconds - Duration of the generation.
 * @param request - What was generated, and with which service.
 * @returns The message.
 */
function doneMessage(truncated: boolean, seconds: number, request: GenerationRequest): string {
  if (truncated)
    return "Texte coupé : le modèle a atteint sa limite de longueur. Régénérez, ou raccourcissez l'annonce."
  return `Généré en ${formatDuration(seconds)} avec ${request.cloud.name} · ${request.model}. Relisez attentivement : une IA peut se tromper.`
}

/**
 * Sends the request to the online service and streams the answer.
 * @param request - What to generate, and with which service.
 * @param signal - Cancels the request.
 * @param onText - Receives each new piece of text.
 * @returns `truncated` is true when the answer hit the length limit.
 * @throws Error if no model is chosen, or if the service fails.
 */
async function streamFromCloud(request: GenerationRequest, signal: AbortSignal, onText: (text: string) => void) {
  const { cloud, model, messages } = request
  if (!model) throw new Error(`Cliquez sur « Vérifier » à côté de votre clé ${cloud.name} pour choisir un modèle.`)
  return generateInCloud(cloud.id, loadKey(cloud.id).key, model, messages, onText, signal)
}

type UpdateDocs = (kinds: DocKind[], change: (current: DocState) => DocState) => void
type Outcome = { kind: 'done'; truncated: boolean } | { kind: 'stopped' } | { kind: 'error'; message: string }

/**
 * Streams the answer of the service into the requested documents.
 * @param request - What to generate, and with which service.
 * @param signal - Aborted when the user clicks "Arrêter".
 * @param updateDocs - Updates the documents.
 * @returns Done (and whether the text was cut), stopped by the user, or failed with a message.
 */
async function streamIntoDocs(
  request: GenerationRequest,
  signal: AbortSignal,
  updateDocs: UpdateDocs,
): Promise<Outcome> {
  let receivedText = false
  /**
   * Ends the generation of the requested documents.
   * @param phase - Final phase; a stopped generation keeps what was received.
   */
  const finish = (phase: Phase) => {
    const stoppedPhase = receivedText ? 'done' : 'idle'
    updateDocs(request.kinds, (current) => ({ ...current, phase: signal.aborted ? stoppedPhase : phase }))
  }
  try {
    const result = await streamFromCloud(request, signal, (text) => {
      receivedText = true
      updateDocs(request.kinds, (current) => ({ ...current, raw: current.raw + text, phase: 'streaming' }))
    })
    if (!receivedText && !signal.aborted)
      throw new Error("Le modèle n'a produit aucun texte. Réessayez, ou choisissez un autre modèle ou moteur.")
    finish('done')
    return signal.aborted ? { kind: 'stopped' } : { kind: 'done', truncated: result.truncated }
  } catch (generationError) {
    // Only a click on "Arrêter" is silent: any other error is shown.
    finish('error')
    if (signal.aborted) return { kind: 'stopped' }
    return { kind: 'error', message: (generationError as Error).message || String(generationError) }
  }
}

/**
 * Holds the letter and the CV, and generates them with an online service.
 * @returns Both documents, the one being generated, the timer and the actions.
 */
export function useGeneration() {
  const [docs, setDocs] = useState<Record<DocKind, DocState>>({ letter: EMPTY_DOC, cv: EMPTY_DOC })
  const abortController = useRef<AbortController | null>(null)
  useEffect(() => () => abortController.current?.abort(), [])
  const running = (['letter', 'cv'] as const).find((kind) => isRunning(docs[kind].phase)) ?? null
  const timer = useTimer(running !== null)

  /**
   * Updates the state of some documents.
   * @param kinds - Documents to update.
   * @param change - Computes the new state from the current one.
   */
  const updateDocs = useCallback((kinds: DocKind[], change: (current: DocState) => DocState) => {
    setDocs((all) => ({ ...all, ...Object.fromEntries(kinds.map((kind) => [kind, change(all[kind])])) }))
  }, [])

  /**
   * Generates the requested documents, streaming the text, and reports the result.
   * @param request - What to generate, and with which service.
   * @param onNotice - Shows the result or the error.
   */
  const generate = async (request: GenerationRequest, onNotice: (notice: Notice) => void) => {
    abortController.current?.abort()
    const controller = new AbortController()
    abortController.current = controller
    timer.restart()
    onNotice(null)
    updateDocs(request.kinds, () => ({ raw: '', edited: null, phase: 'waiting' }))
    const outcome = await streamIntoDocs(request, controller.signal, updateDocs)
    if (outcome.kind === 'done') {
      onNotice({ kind: 'info', text: doneMessage(outcome.truncated, timer.secondsSinceStart(), request) })
    }
    if (outcome.kind === 'error') onNotice({ kind: 'error', text: outcome.message })
  }

  return {
    docs,
    running,
    elapsedSeconds: timer.elapsedSeconds,
    updateDocs,
    generate,
    stop: () => abortController.current?.abort(),
  }
}
