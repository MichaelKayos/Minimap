/**
 * Ein Lauf der eigenen Schleife (ADR 0029): Nachrichten und Werkzeuge an `/api/chat`, Text und Überlegung als
 * Ereignisse, Werkzeugaufrufe über das Register, Schreiben erst nach Freigabe, Ergebnisse als Nachricht `tool`
 * zurück, bis das Modell ohne Aufruf endet. Grenzen: 25 Werkzeugaufrufe je Lauf (G27), `num_ctx` (G7). Ein Absturz
 * des Servers wird nicht wiederholt (G18). Unterbrechen (G16): Der Stream endet, ein begonnenes Werkzeug läuft zu
 * Ende, der bisherige Text bleibt.
 */
import { randomUUID } from 'node:crypto'
import { toolReasonMessage, toolResultText } from '../../../shared/local-agent/tools'
import type { AbsolutePath } from '../../../shared/brands'
import type { PromptTextOf } from '../../../shared/prompts/text-of'
import type { PromptTextId } from '../../../shared/prompts/texts/ids'
import type { OllamaModel } from '../../../shared/sessions/ollama'
import type { NativeEvent } from '../../../shared/sessions/native-session'
import type { NativeReason } from '../../../shared/sessions/native-values'
import type { ToolRegistry, ToolResult } from '../../ports/local-tools'
import type {
  OllamaApi,
  OllamaChatDone,
  OllamaMessage,
  OllamaReason,
  OllamaTool,
  OllamaToolCall
} from '../../ports/ollama-api'
import type { OllamaContext } from './context-store'
import { approvalRequest, finishedTool, offeredTools, runningTool } from './tool-events'

/** So viele Werkzeugaufrufe hat ein Lauf (G27); danach endet er mit „Schrittgrenze erreicht“. */
export const STEP_LIMIT = 25

/**
 * Ab diesem Anteil von `num_ctx` gilt der Kontext als voll (G33). Ollama wirft bei einem Überlauf still die ältesten
 * Nachrichten weg, bis der Rest passt; der gekürzte Prompt liegt darum nahe an der Grenze (gemessen mit 0.40.24 bei
 * `num_ctx` 2048: 1790 und 1800 Tokens).
 */
export const WINDOW_FULL = 0.85

/** Dieselbe Grenze wie bei Claude und Codex: so viel Überlegung je Lauf hält das Journal, der Rest fällt weg. */
const REASONING_LIMIT = 256 * 1024
const REASONING_CHUNK = 100000

type RunEvent = Extract<NativeEvent, { runId: unknown }>
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never
export type RunBody = DistributiveOmit<RunEvent, 'sessionId' | 'sequence' | 'runId'>
type Request = Extract<NativeEvent, { kind: 'requested' }>['request']
/** Woran ein Lauf scheitern kann; der Agenten-Turn übersetzt jeden davon (`agent-turns.ts`). */
export type LoopReason = Extract<
  NativeReason,
  | 'server-crashed'
  | 'offline'
  | 'missing'
  | 'timeout'
  | 'invalid-result'
  | 'signed-out'
  | 'rate-limited'
  | 'unsupported'
  | 'step-limit'
  | 'context-full'
  | 'storage'
  | 'failed'
>
type RunEnd = { kind: 'completed' } | { kind: 'interrupted' } | { kind: 'failed'; reason: LoopReason }

export interface RunSetup {
  api: Pick<OllamaApi, 'chat'>
  /** Ohne Register keine Werkzeuge: Das Modell kann keine (G6). */
  registry: ToolRegistry | undefined
  readOnly: boolean
  model: OllamaModel
  think: boolean
  contextLength: number
  system: string
  /** Die Prompttexte des Laufs (cli-aufrufe/42): die Sätze der Werkzeugergebnisse in der Sprache der App. */
  text: PromptTextOf
  cwd: AbsolutePath
  context: OllamaContext
  save(): Promise<boolean>
  emit(body: RunBody): void
  /** Wartet auf die Antwort; beim Unterbrechen gilt sie als abgelehnt (G16). */
  ask(request: Request): Promise<'approve' | 'deny'>
  signal: AbortSignal
  /** So viele Werkzeugaufrufe statt `STEP_LIMIT`; ein Agenten-Turn hat dazu seine Frist. */
  steps?: number | undefined
}

// Der Server brach weg (G18): kein Wiederholen, das eigene Wort statt „Verbindung verloren“.
const failures: Partial<Record<OllamaReason, LoopReason>> = {
  'server-gone': 'server-crashed',
  'server-unreachable': 'offline',
  'model-missing': 'missing',
  timeout: 'timeout',
  'signed-out': 'signed-out',
  'rate-limited': 'rate-limited',
  'invalid-reply': 'invalid-result'
}

/**
 * Ein Grund der API als Ende des Laufs. Ein 400 heißt, was die Fähigkeiten des Modells sagen, nie der Text. Nicht
 * erreichbar nach einer Antwort dieses Laufs heißt: Der Server brach zwischen zwei Runden weg (G18).
 */
function failureOf(reason: OllamaReason, setup: RunSetup, progress: Progress): LoopReason {
  const lacking = (progress.tools.length > 0 && !setup.model.tools) || (setup.think && !setup.model.thinking)
  if (reason === 'rejected' && lacking) return 'unsupported'
  if (reason === 'server-unreachable' && progress.answered) return 'server-crashed'
  return loopReason(reason)
}

/** Der Grund der API in einem Lauf, ohne Blick auf Fähigkeiten und Verlauf. */
export const loopReason = (reason: OllamaReason): LoopReason => failures[reason] ?? 'failed'

async function round(setup: RunSetup, progress: Progress) {
  const { context, emit } = setup
  let text = ''
  let thinking = ''
  const calls: OllamaToolCall[] = []
  // Eine Überlegung wie bei Claude und Codex (native-agent-sessions/56): leerer Text markiert Beginn und Ende.
  let pondering = false
  const ponder = (part: string) => emit({ kind: 'reasoning', text: part, observedAt: Date.now() })
  const settle = () => {
    if (pondering) ponder('')
    pondering = false
  }
  const messages: OllamaMessage[] = [{ role: 'system', content: setup.system }, ...context.messages]
  const reply = await setup.api.chat(
    {
      model: setup.model.name,
      messages,
      ...(progress.tools.length && { tools: [...progress.tools] }),
      // Nur an Modelle mit `thinking`: Sonst lehnt Ollama mit 400 ab (Befund §4). Aus ist die Vorgabe (G20).
      // Kennt das Modell kein Aus, stünden seine Gedanken mit `false` im Text der Antwort und blieben im Verlauf.
      ...(setup.model.thinking && { think: setup.think || setup.model.thinksAlways === true }),
      contextLength: setup.contextLength
    },
    setup.signal,
    (part) => {
      if (part.kind === 'thinking') {
        if (!part.text) return
        thinking += part.text
        if (!pondering) ponder('')
        pondering = true
        const kept = part.text.slice(0, Math.max(0, REASONING_LIMIT - progress.pondered))
        progress.pondered += kept.length
        for (let i = 0; i < kept.length; i += REASONING_CHUNK) ponder(kept.slice(i, i + REASONING_CHUNK))
        return
      }
      settle()
      if (part.kind === 'text') {
        text += part.text
        emit({ kind: 'text-delta', text: part.text })
      } else calls.push({ id: part.id, name: part.name, arguments: part.arguments })
    }
  )
  // Bricht die Antwort ab, bleibt die Überlegung offen: Das Ende des Laufs zeigt sie als abgebrochen.
  if (!('reason' in reply)) settle()
  // Auch ein abgebrochener Text bleibt im Kontext: Das Modell sieht, was es schon sagte.
  if (text || thinking || calls.length)
    context.messages.push({
      role: 'assistant',
      content: text,
      ...(thinking && { thinking }),
      ...(calls.length && { toolCalls: calls })
    })
  return { reply, calls }
}

type ToolImages = Extract<ToolResult, { text: string }>['images']

/** Ein Grund oder ein gemeldeter Fehler des Werkzeugs (`failed`, wie `isError` bei MCP) gilt als gescheitert. */
const statusOf = (result: ToolResult) => ('reason' in result || result.failed ? 'failed' : 'completed')

async function callTool(
  setup: RunSetup,
  registry: ToolRegistry,
  offered: ReadonlySet<string>,
  call: OllamaToolCall
): Promise<{ text: string; images?: ToolImages }> {
  const running = runningTool(call, setup.cwd)
  setup.emit({ kind: 'tool', tool: running })
  // Ein Aufruf eines nicht angebotenen Werkzeugs (etwa Schreiben im Profil „nur lesen“) läuft nie.
  if (!offered.has(call.name)) {
    const text = toolReasonMessage('unknown-tool', setup.text)
    setup.emit({ kind: 'tool', tool: finishedTool(running, 'failed', text) })
    return { text }
  }
  // Ohne Abbruch: Ein begonnenes Werkzeug endet noch (G16).
  const step = await registry.call(call.name, call.arguments, { folder: setup.cwd, callId: call.id, text: setup.text })
  if (step.kind === 'result') {
    const text = toolResultText(step.result, setup.text)
    setup.emit({ kind: 'tool', tool: finishedTool(running, statusOf(step.result), text) })
    return { text, ...('images' in step.result && { images: step.result.images }) }
  }
  const request = approvalRequest(call, step.preview, randomUUID(), step.serverEntry)
  if (!request || setup.readOnly) {
    const text = setup.text('ollama.result.not-approvable')
    setup.emit({ kind: 'tool', tool: finishedTool(running, 'failed', text) })
    return { text }
  }
  setup.emit({ kind: 'requested', request })
  if ((await setup.ask(request)) === 'deny') {
    // Beim Unterbrechen gilt die Freigabe als abgelehnt (G16), das Modell erfährt aber die Unterbrechung.
    const text = setup.text(setup.signal.aborted ? 'ollama.result.approval-interrupted' : 'ollama.result.declined')
    setup.emit({ kind: 'tool', tool: finishedTool(running, 'declined', text) })
    return { text }
  }
  const result = await step.apply()
  const text = toolResultText(result, setup.text)
  setup.emit({ kind: 'tool', tool: finishedTool(running, statusOf(result), text, step.preview) })
  return { text }
}

interface Progress {
  tools: OllamaTool[]
  offered: ReadonlySet<string>
  usage: { input: number; output: number }
  steps: number
  /** Ob der Server in diesem Lauf schon antwortete. */
  answered: boolean
  /** Gemeldete Zeichen der Überlegung in diesem Lauf, über alle Runden (`REASONING_LIMIT`). */
  pondered: number
}

/** Die Aufrufe einer Antwort. Jeder bekommt eine Antwort, auch ein nicht ausgeführter: So bleibt der Kontext für
 * die nächste Nachricht vollständig. Ergibt, ob die Schrittgrenze Aufrufe übersprang. */
async function callTools(setup: RunSetup, progress: Progress, calls: readonly OllamaToolCall[]) {
  let skipped = false
  for (const call of calls) {
    let answer: Awaited<ReturnType<typeof callTool>>
    if (setup.signal.aborted) answer = { text: setup.text('ollama.result.interrupted') }
    else if (progress.steps >= (setup.steps ?? STEP_LIMIT) || !setup.registry) {
      skipped = true
      answer = { text: setup.text('ollama.result.step-limit') }
    } else {
      progress.steps++
      answer = await callTool(setup, setup.registry, progress.offered, call)
    }
    const { text: content, images } = answer
    setup.context.messages.push({
      role: 'tool',
      content,
      toolCallId: call.id,
      toolName: call.name,
      ...(images && { images: images.map(({ data }) => data) })
    })
  }
  return skipped
}

/**
 * Ob der Prompt das Fenster füllt (G33): Ollama kürzt still und ohne `done_reason: length`, darum gilt ein Prompt ab
 * `WINDOW_FULL` von `num_ctx` als voll. Stark verdichtender Inhalt (Trennlinien, Leerraum) zählt wenige Tokens und
 * löst die Regel nie aus. Ohne Zahl (0) kein Vergleich.
 */
export function windowFull(promptTokens: number, limit: number): boolean {
  return promptTokens > 0 && promptTokens >= limit * WINDOW_FULL
}

/** Verbrauch und Füllung einer Antwort (G21); ob der Kontext voll ist (G7), auch still gekürzt (G33). */
function account(setup: RunSetup, progress: Progress, done: OllamaChatDone): boolean {
  const { promptTokens, outputTokens, doneReason } = done
  progress.usage.input += promptTokens
  progress.usage.output += outputTokens
  const used = promptTokens + outputTokens
  const limit = setup.contextLength
  setup.emit({
    kind: 'context-usage',
    usage: { used: Math.min(used, limit), limit, origin: 'reported', measuredAt: Date.now() }
  })
  return windowFull(promptTokens, limit) || doneReason === 'length' || used >= limit
}

/**
 * Brach die Antwort ab oder füllte sie den Kontext, nachdem schon Werkzeugaufrufe kamen, bekommt jeder eine Antwort
 * „nicht ausgeführt“: Sonst schickte die nächste Nachricht Aufrufe ohne Ergebnis.
 */
function unanswered(setup: RunSetup, calls: readonly OllamaToolCall[], said: PromptTextId) {
  const content = setup.text(said)
  for (const call of calls)
    setup.context.messages.push({ role: 'tool', content, toolCallId: call.id, toolName: call.name })
}

/** Das Ende einer Runde ohne Antwort: unterbrochen oder gescheitert, offene Aufrufe beantwortet (`unanswered`). */
function brokenOff(
  setup: RunSetup,
  progress: Progress,
  reason: OllamaReason,
  calls: readonly OllamaToolCall[]
): RunEnd {
  const canceled = reason === 'canceled'
  unanswered(setup, calls, canceled ? 'ollama.result.interrupted' : 'ollama.result.broken-off')
  return canceled ? { kind: 'interrupted' } : { kind: 'failed', reason: failureOf(reason, setup, progress) }
}

/** Eine Runde: Antwort des Modells, Verbrauch, Werkzeuge. Ein Ende, oder `undefined` für die nächste Runde. */
async function nextRound(setup: RunSetup, progress: Progress): Promise<RunEnd | undefined> {
  if (setup.signal.aborted) return { kind: 'interrupted' }
  const { reply, calls } = await round(setup, progress)
  if ('reason' in reply) return brokenOff(setup, progress, reply.reason, calls)
  progress.answered = true
  // Ohne Verdichtung (G7): Voll ist voll, auch wenn die Antwort noch fertig wurde; ihre Aufrufe laufen nicht mehr.
  if (account(setup, progress, reply.value)) {
    unanswered(setup, calls, 'ollama.result.context-full')
    return { kind: 'failed', reason: 'context-full' }
  }
  if (!calls.length) return { kind: 'completed' }
  const skipped = await callTools(setup, progress, calls)
  if (!(await setup.save())) return { kind: 'failed', reason: 'storage' }
  if (setup.signal.aborted) return { kind: 'interrupted' }
  return skipped ? { kind: 'failed', reason: 'step-limit' } : undefined
}

/** Ein Lauf ab der Nachricht `prompt`; endet nie mit einer Ausnahme. Der Kontext ist danach gespeichert. */
export async function runLoop(setup: RunSetup, prompt: string): Promise<RunEnd> {
  const listing = setup.registry && setup.model.tools ? setup.registry.list() : []
  const tools = offeredTools(listing, setup.readOnly)
  const progress: Progress = {
    tools,
    offered: new Set(tools.map((tool) => tool.name)),
    usage: { input: 0, output: 0 },
    steps: 0,
    answered: false,
    pondered: 0
  }
  setup.context.messages.push({ role: 'user', content: prompt })
  let end: RunEnd | undefined
  while (!end) end = await nextRound(setup, progress)
  const saved = await setup.save()
  const { input, output } = progress.usage
  if (input || output) setup.emit({ kind: 'usage', inputTokens: input, outputTokens: output })
  return saved || end.kind === 'failed' ? end : { kind: 'failed', reason: 'storage' }
}
