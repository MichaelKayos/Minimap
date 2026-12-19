/**
 * Ein Gespräch mit Ollama als native Session: höchstens ein Lauf zugleich, Folgenummern der Ereignisse, offene
 * Freigaben und Unterbrechen (G16). Das Gespräch hält den vollen Kontext im Speicher und schreibt ihn nach jedem
 * Schritt in seine Datei (G10). Wer schreiben darf, sichert der Besitzschutz des Hauptprozesses; hier gibt es je
 * Session und je Thread höchstens ein offenes Gespräch.
 */
import * as v from 'valibot'
import type { SessionId } from '../../../shared/brands'
import { imageFile } from '../../../shared/sessions/native-context'
import type { NativeStart, ProviderAnswer } from '../../../shared/sessions/native-provider'
import { nativeEvent, type NativeEvent, type NativeSnapshot } from '../../../shared/sessions/native-session'
import type { NativeReason } from '../../../shared/sessions/native-values'
import type { OllamaModel } from '../../../shared/sessions/ollama'
import type { MailToolHandler, NativeReply } from '../../ports/native-agent-provider'
import type { ToolRegistry, ToolRun } from '../../ports/local-tools'
import type { OllamaApi } from '../../ports/ollama-api'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { ContextStore, OllamaContext } from './context-store'
import { chatModel } from './models'
import { systemPrompt } from './prompt'
import { runLoop, type RunBody } from './run'
import { offeredTools } from './tool-events'

type Emit = (event: NativeEvent) => void
type Request = Extract<NativeEvent, { kind: 'requested' }>['request']
type Snapshot = Extract<NativeSnapshot, { phase: 'free' }>
type Decision = 'approve' | 'deny'

/**
 * Was alle Gespräche teilen; `contextLength` und `tools` kommen aus dem Zusammenbau (ollama-integration/09, /10).
 * `tools` baut das Register je Lauf: Was die Session darf, bestimmt die angebotenen Werkzeuge (G28). `mail`: der
 * über `bindMail` gebundene Handler, gefragt bei jedem Start.
 */
export interface ConversationDeps {
  api: OllamaApi
  store: ContextStore
  files: Pick<EnvironmentFiles, 'readText'>
  tools: (run: ToolRun) => Promise<ToolRegistry>
  contextLength: (model: string) => number
  mail?: () => MailToolHandler | undefined
  /** Das Ende der Session (Schließen, Löschen, Ende der App): Ihre MCP-Server enden mit ihr (ollama-integration/11). */
  ended?: ((sessionId: SessionId) => void) | undefined
}

interface Active {
  runId: NativeStart['runId']
  controller: AbortController
  pending: Map<string, { request: Request; settle(decision: Decision): void }>
  done: Promise<void>
}

/** Die Fähigkeiten des Modells aus `/api/show`; ohne Antwort ist das Modell nicht nutzbar. */
async function modelOf(api: OllamaApi, name: string): Promise<NativeReply<OllamaModel>> {
  const show = await api.show(name)
  if ('reason' in show) return { reason: show.reason === 'model-missing' ? 'missing' : 'offline' }
  const model = chatModel({ name, size: 0, contextLength: show.value.contextLength ?? null }, show.value.capabilities)
  return model ? { value: model } : { reason: 'unsupported' }
}

/** Bezüge wie bei Codex als JSON-Zeilen vor dem Auftrag; Bilder und Skills kann die Schleife nicht. */
function userText(input: NativeStart): NativeReply<string> {
  const contents = new Map(input.contents?.map((item) => [item.index, item.text]))
  const lines: string[] = []
  for (const [index, ref] of input.references.entries()) {
    if (ref.kind === 'skill' || (ref.kind === 'attachment' && imageFile.test(ref.name)))
      return { reason: 'unsupported' }
    const text = contents.get(index)
    if (ref.kind !== 'quote' && ref.kind !== 'review-line' && text === undefined) return { reason: 'invalid-input' }
    lines.push(JSON.stringify(text === undefined ? ref : { ...ref, text }))
  }
  return { value: [...lines, input.prompt].join('\n') }
}

/** Was ein Start prüft, bevor er etwas sendet: Profil, Shell, festes Modell (G22), Denken nur mit `thinking`. */
function refusal(input: NativeStart, context: OllamaContext, model: OllamaModel): NativeReason | undefined {
  const { profile, shell, effort } = input.config
  if (shell || (profile !== 'read-only' && profile !== 'approval')) return 'unsupported'
  if (context.model !== null && context.model !== model.name) return 'unsupported'
  if (effort !== null && (effort !== 'high' || !model.thinking)) return 'unsupported'
}

export function ollamaConversation(
  deps: ConversationDeps,
  snapshot: Snapshot,
  cwd: NativeStart['config']['cwd'],
  context: OllamaContext,
  emit: Emit,
  remove: () => void
) {
  const { sessionId, threadId } = snapshot
  let sequence = snapshot.sequence
  let active: Active | undefined
  let starting = false
  let closed: Promise<void> | undefined
  let prompt: string | undefined

  function send(body: RunBody | { kind: 'closed' }, runId?: NativeStart['runId']) {
    const event = v.safeParse(nativeEvent, { ...body, sessionId, sequence: sequence + 1, ...(runId && { runId }) })
    // Nur geprüfte Ereignisse; ein ungültiges fällt weg, ohne Lücke in der Folge.
    if (!event.success) return
    sequence = event.output.sequence
    emit(event.output)
  }

  function denyAll(run: Active) {
    for (const [requestId, item] of run.pending) {
      run.pending.delete(requestId)
      send(
        { kind: 'resolved', decision: 'deny', requestId: item.request.requestId, actionId: item.request.actionId },
        run.runId
      )
      item.settle('deny')
    }
  }

  /** Das Register des Laufs; die Mail-Werkzeuge rufen den Handler mit Session und Lauf (`bindMail`). */
  function registryFor(input: NativeStart, readOnly: boolean) {
    const handler = deps.mail?.()
    const mail: ToolRun['mail'] =
      handler && ((callId, action) => handler({ sessionId, runId: input.runId, callId, action }))
    return deps.tools({ folder: input.config.cwd, sessionId, readOnly, mail })
  }

  /**
   * Beginnt den Lauf; `false`, wenn die Session schloss, während Register oder Systemprompt warteten: Dann folgt kein
   * Ereignis mehr nach `closed`, und das Ende der Session hat ihre Server schon geschlossen.
   */
  async function begin(input: NativeStart, model: OllamaModel, text: string): Promise<boolean> {
    const readOnly = input.config.profile === 'read-only'
    const registry = model.tools ? await registryFor(input, readOnly) : undefined
    if (closed) return false
    const offered = registry ? offeredTools(registry.list(), readOnly) : []
    const system = await systemPrompt(deps.files, {
      cwd: input.config.cwd,
      tools: offered.map((tool) => tool.name),
      writes: !readOnly
    })
    if (closed) return false
    prompt = system
    const run: Active = {
      runId: input.runId,
      controller: new AbortController(),
      pending: new Map(),
      done: Promise.resolve()
    }
    context.model = model.name
    active = run
    send({ kind: 'started', config: input.config }, run.runId)
    run.done = runLoop(
      {
        api: deps.api,
        registry,
        readOnly,
        model,
        think: input.config.effort === 'high',
        contextLength: deps.contextLength(model.name),
        system,
        cwd: input.config.cwd,
        context,
        save: () => deps.store.write(threadId, context),
        emit: (body) => send(body, run.runId),
        ask: (request) =>
          new Promise<Decision>((settle) => {
            if (run.controller.signal.aborted) return settle('deny')
            run.pending.set(request.requestId, { request, settle })
          }),
        signal: run.controller.signal
      },
      text
    ).then((end) => {
      denyAll(run)
      active = undefined
      if (end.kind === 'failed') send({ kind: 'failed', reason: end.reason, reusable: true }, run.runId)
      // Kam das Unterbrechen nach der letzten Antwort, gilt es trotzdem: Der Hauptprozess wartet auf „unterbrochen“.
      else send({ kind: run.controller.signal.aborted ? 'interrupted' : end.kind }, run.runId)
    })
    return true
  }

  function blocked(input: NativeStart): NativeReason | undefined {
    if (closed) return 'connection-lost'
    if (active || starting) return 'busy'
    if (input.sessionId !== sessionId) return 'wrong-session'
    if (input.config.cwd !== cwd) return 'missing-folder'
  }

  async function start(input: NativeStart): Promise<NativeReply<true>> {
    const reason = blocked(input)
    if (reason) return { reason }
    const text = userText(input)
    if ('reason' in text) return text
    starting = true
    try {
      const model = await modelOf(deps.api, input.config.model)
      if ('reason' in model) return model
      const refused = refusal(input, context, model.value)
      if (refused) return { reason: refused }
      if (closed || !(await begin(input, model.value, text.value))) return { reason: 'connection-lost' }
      return { value: true }
    } finally {
      starting = false
    }
  }

  function interrupt(runId: string): NativeReply<true> {
    if (!active || active.runId !== runId) return { reason: 'wrong-run' }
    active.controller.abort()
    // Offene Freigaben gelten als abgelehnt (G16).
    denyAll(active)
    return { value: true }
  }

  function answer(input: ProviderAnswer): NativeReply<true> {
    if (!active || active.runId !== input.runId) return { reason: 'wrong-run' }
    const item = active.pending.get(input.requestId)
    if (!item || item.request.actionId !== input.actionId || item.request.subject !== input.subject)
      return { reason: 'wrong-request' }
    if (input.decision === 'reply') return { reason: 'unsupported' }
    active.pending.delete(input.requestId)
    send(
      {
        kind: 'resolved',
        decision: input.decision,
        requestId: item.request.requestId,
        actionId: item.request.actionId
      },
      active.runId
    )
    item.settle(input.decision)
    return { value: true }
  }

  function close(): Promise<void> {
    closed ??= (async () => {
      const run = active
      if (run) {
        run.controller.abort()
        denyAll(run)
        await run.done
      }
      remove()
      deps.ended?.(sessionId)
      send({ kind: 'closed' })
    })()
    return closed
  }

  return {
    threadId,
    start,
    interrupt,
    answer,
    close,
    /** Der Systemprompt des letzten Laufs, für die Session-Details (G17, ollama-integration/08). */
    prompt: () => prompt
  }
}

export type OllamaConversation = ReturnType<typeof ollamaConversation>
