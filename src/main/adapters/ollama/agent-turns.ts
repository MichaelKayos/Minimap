/**
 * `AgentTurns` für Ollama (agent-inbox/61): die eigene Schleife (`run.ts`) ohne Aufsicht, mit den Werkzeugen des Ordners
 * und in V2 denen der Inbox. Ollama kennt keine Sessions; Minimap hält den Verlauf unter der Session-ID der Inbox, in
 * einem eigenen Ordner neben dem des Chats. Er geht nur an den eingestellten Server (`ollamaPort`).
 *
 * Niemand beantwortet Rückfragen: Was das Profil nicht deckt, lehnt die Schleife ab, und der Turn endet mit
 * `permission-required`. `full` gibt es nicht: Ollama hat keine Regeln des Nutzers, gegen die Minimap Befehle prüfen
 * könnte.
 */
import * as v from 'valibot'
import {
  turnInputSchema,
  type TurnDecision,
  type TurnEvent,
  type TurnFailureReason,
  type TurnInput
} from '../../../shared/agent-provider'
import type { SessionId } from '../../../shared/brands'
import { OLLAMA_TURN_PROFILES, profileList } from '../../../shared/cli-calls/profiles'
import type { Refused } from '../../../shared/file-problem'
import { FORBIDDEN_REASONS } from '../../../shared/local-agent/tools'
import { composeTurnPrompt, DECISION_SCHEMA, turnRefusal } from '../../../shared/prompts/compose'
import { catalogueTexts, fillPlaceholders, type PromptTextOf } from '../../../shared/prompts/text-of'
import type { AgentTurns, TurnGuard } from '../../ports/agent-provider'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { ToolRegistry, ToolResult, TurnToolSource } from '../../ports/local-tools'
import type { OllamaApi, OllamaCapability, OllamaMessage } from '../../ports/ollama-api'
import { readableText, readDecision } from '../decision-text'
import { failure, turnEvents, type TurnEvents } from '../turn-events'
import type { ContextStore, OllamaContext } from './context-store'
import { chatModel } from './models'
import { systemPrompt } from './prompt'
import { resultBudget, type ResultBudget } from './result-budget'
import { loopReason, runLoop, windowFull, type LoopReason, type RunBody, type RunSetup } from './run'

export interface OllamaTurnsDeps {
  api: Pick<OllamaApi, 'show' | 'chat'>
  /** Die Verläufe der Turns; nicht der Ordner des Chats, denn dort räumt das Löschen einer Session auf. */
  store: ContextStore
  files: Pick<EnvironmentFiles, 'readText' | 'dataFolder' | 'guarded'>
  tools: TurnToolSource
  contextLength: (model: string) => number
  promptText?: PromptTextOf | undefined
  now?: (() => number) | undefined
}

/** So viele Werkzeugaufrufe hat ein Turn; vorher endet er meist an seiner Frist. */
const TURN_STEPS = 200
/**
 * Ab diesem Anteil von `num_ctx` behält Minimap den Verlauf nicht: Ollama verdichtet nicht, der nächste Turn liefe
 * über. Er baut die Session dann aus dem Gespräch der Inbox neu auf.
 */
const KEEP_BELOW = 0.5

/** Jeder Grund der Schleife als Grund des Turns. Brach der Server mitten im Turn weg, ist der Ausgang offen. */
const reasons: Readonly<Record<LoopReason, TurnFailureReason>> = {
  'server-crashed': 'unclear',
  offline: 'offline',
  missing: 'model-missing',
  timeout: 'timeout',
  'invalid-result': 'unclear',
  'signed-out': 'signed-out',
  'rate-limited': 'rate-limited',
  unsupported: 'model-without-tools',
  'step-limit': 'failed',
  'context-full': 'too-large',
  storage: 'failed',
  failed: 'failed'
}

const FORBIDDEN: readonly string[] = FORBIDDEN_REASONS
/** So lang darf der Hinweis sein, mit dem ein Werkzeug seine eigene Kürzung nennt. */
const NOTE_CHARS = 300
/** Ein lokales Modell denkt oder denkt nicht. */
const THINKS: readonly string[] = ['high', 'xhigh', 'max']

interface Prepared {
  mayStart?: TurnGuard | undefined
  input: TurnInput
  model: string
  capabilities: readonly OllamaCapability[]
  thinksAlways: true | undefined
  text: string
  writes: boolean
  context: OllamaContext
}

interface Ready {
  prepared: Prepared
  model: RunSetup['model']
  registry: ToolRegistry
  save: () => Promise<boolean>
}

interface Watch {
  sees: boolean
  signal: AbortSignal
  budget: ResultBudget
  text: PromptTextOf
  forbidden: () => void
}

/**
 * Das Register des Turns: mit Abbruch, ohne Bilder für ein Modell, das keine sieht, mit Blick auf Verbotenes und mit
 * Ergebnissen, die ins Fenster passen. Ein Werkzeug der Inbox kennt die Grenze nicht; sein Text endet dann mittendrin.
 */
function watchedRegistry(registry: ToolRegistry, { sees, signal, budget, text, forbidden }: Watch): ToolRegistry {
  const cut = (result: ToolResult, most: number): ToolResult => {
    if ('reason' in result || result.text.length <= most + NOTE_CHARS) return result
    const note = fillPlaceholders(text('ollama.result.cut'), { count: String(most) })
    return { ...result, text: `${result.text.slice(0, most)}\n${note}` }
  }
  return {
    list: () => registry.list().filter(({ name }) => sees || name !== 'view_image'),
    async call(name, input, context) {
      const most = budget.most()
      const step = await registry.call(name, input, { ...context, signal, maxChars: most })
      if (step.kind === 'approval') {
        forbidden()
        return step
      }
      const result = cut(step.result, most)
      if ('text' in result) budget.gave(result.text.length)
      else if (FORBIDDEN.includes(result.reason)) forbidden()
      return { ...step, result }
    }
  }
}

/** Der Verlauf ohne Bilder: Sie füllten die Datei, und das Modell kann sie noch einmal ansehen. */
const withoutImages = (messages: readonly OllamaMessage[]) => messages.map(({ images: _, ...message }) => message)

/** Die letzte Nachricht des Modells; ihr Text ist die Antwort. */
const lastText = ({ messages }: OllamaContext) => messages.findLast(({ role }) => role === 'assistant')?.content

/** Der laufende Text eines Turns; je Antwort des Modells beginnt das Lesen neu. */
function readableRuns(events: Pick<TurnEvents, 'emit' | 'text'>, budget: ResultBudget) {
  let read = readableText()
  let used = 0
  return {
    observe(body: RunBody) {
      if (body.kind === 'text-delta') events.text(read(body.text))
      if (body.kind === 'usage')
        events.emit({ kind: 'usage', inputTokens: body.inputTokens, outputTokens: body.outputTokens })
      if (body.kind !== 'context-usage') return
      read = readableText()
      used = body.usage?.used ?? 0
      budget.measured(used)
    },
    used: () => used
  }
}

/**
 * Die Entscheidung: aus der letzten Antwort, sonst aus einer weiteren Anfrage ohne Werkzeuge, deren Form Ollama
 * erzwingt (`format`). Kleine Modelle antworten nach Werkzeugen oft in Prosa. Scheitert die Anfrage, sagt der Grund es.
 */
async function decide(
  setup: RunSetup,
  events: Pick<TurnEvents, 'emit'>
): Promise<{ decision: TurnDecision; used?: number } | Refused<TurnFailureReason>> {
  const { api, context, system, model, contextLength, signal } = setup
  const read = readDecision(lastText(context))
  if (read) return { decision: read }
  const ask: OllamaMessage = { role: 'user', content: setup.text('turn.decision') }
  let answer = ''
  const reply = await api.chat(
    {
      model: model.name,
      messages: [{ role: 'system', content: system }, ...context.messages, ask],
      // Auch bei `thinksAlways`: Die erzwungene Form lässt keinen Platz für Gedanken im Text.
      ...(model.thinking && { think: false }),
      format: DECISION_SCHEMA,
      contextLength
    },
    signal,
    (part) => {
      if (part.kind === 'text') answer += part.text
    }
  )
  if ('reason' in reply) {
    if (reply.reason === 'canceled') return { reason: 'canceled' }
    // Die Schleife hatte schon Antworten: Ein Server, der jetzt fehlt, brach mitten im Turn weg.
    return { reason: reply.reason === 'server-unreachable' ? 'unclear' : reasons[loopReason(reply.reason)] }
  }
  const { promptTokens, outputTokens, doneReason } = reply.value
  events.emit({ kind: 'usage', inputTokens: promptTokens, outputTokens })
  const decision = readDecision(answer)
  if (!decision) {
    const full = doneReason === 'length' || windowFull(promptTokens, contextLength)
    return { reason: full ? 'too-large' : 'invalid-result' }
  }
  context.messages.push(ask, { role: 'assistant', content: answer })
  return { decision, used: promptTokens + outputTokens }
}

export function ollamaTurns(deps: OllamaTurnsDeps): AgentTurns {
  const { api, store } = deps
  const now = deps.now ?? Date.now
  const promptText = deps.promptText ?? catalogueTexts('en')
  /** Zwei Turns in einer Session schrieben denselben Verlauf. */
  const busy = new Set<SessionId>()

  async function contextOf({ kind, id }: TurnInput['session']): Promise<OllamaContext | Refused<TurnFailureReason>> {
    if (kind === 'new') return { model: null, messages: [] }
    const read = await store.read(id)
    if ('value' in read) return read.value
    // Eine beschädigte Datei hilft niemandem mehr; der Turn baut die Session neu auf wie eine verlorene.
    return { reason: read.reason === 'storage' ? 'failed' : 'session-not-found' }
  }

  async function prepare(candidate: TurnInput, signal: AbortSignal): Promise<Prepared | Refused<TurnFailureReason>> {
    const read = v.safeParse(turnInputSchema, candidate)
    if (!read.success) return { reason: 'invalid-input' }
    const input = read.output
    if ((input.managedMcp || input.ephemeral) && input.session.kind !== 'new') return { reason: 'invalid-input' }
    if (input.deadline <= now()) return { reason: 'timeout' }
    const tools = profileList(OLLAMA_TURN_PROFILES, input.capabilityProfile, 'tools')
    if (!tools) return { reason: 'value-invalid' }
    const composed = composeTurnPrompt(input.prompt, promptText('turn.decision'), 'http-messages')
    if ('reason' in composed) return { reason: turnRefusal(composed) }
    // Ollama hat kein Standardmodell; Minimap wählt keines still.
    if (!input.model) return { reason: 'model-missing' }
    const context = await contextOf(input.session)
    if ('reason' in context) return context
    const shown = await api.show(input.model, signal)
    if ('reason' in shown) return { reason: showReason(shown.reason) }
    const { capabilities, thinksAlways } = shown.value
    if (!capabilities.includes('completion') || !capabilities.includes('tools'))
      return { reason: 'model-without-tools' }
    const writes = tools.includes('write')
    return { input, model: input.model, capabilities, thinksAlways, text: composed.value, writes, context }
  }

  /** Hält den Verlauf fest und startet die Werkzeuge; `session-bound` erst, wenn der Verlauf auf der Platte liegt. */
  async function run(prepared: Prepared, events: TurnEvents, signal: AbortSignal): Promise<TurnEvent> {
    const { input, context, writes, capabilities } = prepared
    const { cwd, session, managedMcp } = input
    const { model: name, thinksAlways } = prepared
    const model = chatModel({ name, size: 0, contextLength: null, thinksAlways }, capabilities)
    if (!model) return failure('model-without-tools')
    const origin = { cwd, threadId: input.threadId }
    const save = () => {
      // Einmalsitzungen hinterlassen auch bei Abbruch keinen Verlauf.
      if (managedMcp || input.ephemeral) return Promise.resolve(true)
      return store.write(session.id, { ...context, messages: withoutImages(context.messages), origin })
    }
    if (prepared.mayStart && !(await prepared.mayStart())) return failure('permission-required')
    context.model = model.name
    if (!(await save())) return failure('failed')
    events.emit({ kind: 'session-bound', sessionId: session.id })
    const tools = await deps.tools({ folder: cwd, writes, handle: managedMcp?.handle, signal })
    if ('reason' in tools) return failure(tools.reason === 'aborted' ? 'canceled' : tools.reason)
    try {
      return await loop({ prepared, model, registry: tools.registry, save }, events, signal)
    } finally {
      await tools.close()
    }
  }

  async function loop({ prepared, model, registry, save }: Ready, events: TurnEvents, signal: AbortSignal) {
    const { input, context, writes, capabilities } = prepared
    const { cwd } = input
    const seen = { forbidden: false, called: false }
    const forbid = () => {
      if (!seen.forbidden) events.emit({ kind: 'permission-required' })
      seen.forbidden = true
    }
    const contextLength = deps.contextLength(model.name)
    const budget = resultBudget(contextLength)
    const sees = capabilities.includes('vision')
    const watched = watchedRegistry(registry, { sees, signal, budget, text: promptText, forbidden: forbid })
    const names = watched.list().map(({ name }) => name)
    const system = await systemPrompt(deps.files, { cwd, tools: names, writes: writes ? 'free' : 'none' }, promptText)
    if (prepared.mayStart && !(await prepared.mayStart())) return failure('permission-required')
    const text = readableRuns(events, budget)
    const setup: RunSetup = {
      api,
      registry: watched,
      readOnly: !writes,
      model,
      think: model.thinking && THINKS.includes(input.effort ?? ''),
      contextLength,
      system,
      text: promptText,
      cwd,
      context,
      save,
      emit(body) {
        if (body.kind === 'tool') seen.called = true
        text.observe(body)
      },
      ask: async () => 'deny',
      signal,
      steps: TURN_STEPS
    }
    const failed = await stopped(await runLoop(setup, prepared.text), input.session, seen)
    if (failed) return failed
    const decided = await decide(setup, events)
    if (signal.aborted) return failure('canceled')
    if ('reason' in decided) {
      if (decided.reason !== 'too-large') return failure(decided.reason)
      return ended(input.session, failure(decided.reason))
    }
    const { decision, used = text.used() } = decided
    const result = { kind: 'result', decision } as const
    if (used >= contextLength * KEEP_BELOW) return ended(input.session, result)
    await save()
    return result
  }

  /** Der Verlauf ist weg; die Inbox soll die Session vergessen, statt sie erst vergeblich fortzusetzen. */
  async function ended<E extends Extract<TurnEvent, { kind: 'result' | 'failure' }>>(
    { id }: TurnInput['session'],
    outcome: E
  ): Promise<E> {
    await store.remove(id)
    return { ...outcome, sessionEnded: true }
  }

  /** Warum nach der Schleife keine Entscheidung kommt; ohne Grund ist sie zu Ende gelaufen. */
  async function stopped(
    end: Awaited<ReturnType<typeof runLoop>>,
    session: TurnInput['session'],
    { forbidden, called }: { forbidden: boolean; called: boolean }
  ): Promise<TurnEvent | undefined> {
    const full = end.kind === 'failed' && end.reason === 'context-full'
    // Schon der alte Verlauf füllte das Fenster, und nichts ist geschehen: neu aufbauen statt scheitern.
    if (full && session.kind === 'resume' && !called) return ended(session, failure('session-not-found'))
    const reason = forbidden ? 'permission-required' : end.kind === 'failed' ? reasons[end.reason] : 'canceled'
    if (full) return ended(session, failure(reason))
    return forbidden || end.kind !== 'completed' ? failure(reason) : undefined
  }

  /** Mit der Frist des Turns; eine abgelaufene Frist ist kein Abbruch durch den Nutzer. */
  async function timed(prepared: Prepared, events: TurnEvents, signal: AbortSignal): Promise<TurnEvent> {
    const late = new AbortController()
    const timer = setTimeout(() => late.abort(), Math.max(0, prepared.input.deadline - now()))
    try {
      const outcome = await run(prepared, events, AbortSignal.any([signal, late.signal]))
      const canceled = outcome.kind === 'failure' && outcome.reason === 'canceled'
      return canceled && late.signal.aborted && !signal.aborted ? failure('timeout') : outcome
    } finally {
      clearTimeout(timer)
    }
  }

  return {
    async *startTurn(candidate, signal, mayStart) {
      const id = candidate.session?.id
      if (busy.has(id)) {
        yield failure('session-busy')
        return
      }
      busy.add(id)
      try {
        const prepared = await prepare(candidate, signal)
        if (signal.aborted || 'reason' in prepared) {
          yield failure(!signal.aborted && 'reason' in prepared ? prepared.reason : 'canceled')
          return
        }
        prepared.mayStart = mayStart
        const events = turnEvents()
        yield* events.stream((stopped) => timed(prepared, events, stopped), signal)
      } finally {
        busy.delete(id)
      }
    }
  }
}

const SHOW_REASONS = ['model-missing', 'signed-out', 'rate-limited', 'canceled'] as const

/** Warum das Modell nicht zu lesen war; ohne Antwort des Servers begann nichts. */
function showReason(reason: Extract<Awaited<ReturnType<OllamaApi['show']>>, Refused<string>>['reason']) {
  return SHOW_REASONS.find((known) => known === reason) ?? 'offline'
}
