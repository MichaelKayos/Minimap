/**
 * Was der App Server während eines Agenten-Turns meldet (agent-inbox/17). Anfragen an einen Menschen beantwortet
 * niemand: Minimap lehnt sie ab, lässt den Turn auslaufen und beendet ihn mit `permission-required`.
 */
import * as v from 'valibot'
import type { TurnEvent, TurnFailureReason } from '../../../shared/agent-provider'
import type { LimitReport } from '../../../shared/provider-quota'
import { FORBIDDEN_REASONS } from '../../../shared/local-agent/tools'
import { asObject } from '../../../shared/util/as-object'
import { failure, type TurnEvents } from '../turn-events'
import { turnReason } from './agent-thread'
import { readableText, readDecision } from '../decision-text'
import { classify, connectionError, type Message, type Rpc } from './rpc'

const tokens = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const usage = v.object({ last: v.object({ inputTokens: tokens, outputTokens: tokens }) })
const finished = v.object({ id: v.string(), status: v.string(), error: v.nullish(v.unknown()) })
const answer = v.object({ type: v.literal('agentMessage'), text: v.string() })
const delta = v.object({ itemId: v.string(), delta: v.string() })
const windows = v.object({
  rateLimits: v.object({ primary: v.nullish(v.unknown()), secondary: v.nullish(v.unknown()) })
})
const usedUp = v.object({
  usedPercent: v.pipe(v.number(), v.minValue(100)),
  resetsAt: v.pipe(v.number(), v.minValue(1))
})

const FILE_CHANGE = 'item/fileChange/requestApproval'
const COMMAND = 'item/commandExecution/requestApproval'
const decision = { decision: 'decline' }
/** Anfragen mit ihrer Ablehnung; die nach weiteren Rechten kennt keine und wird zurückgewiesen. */
const DECLINED: Readonly<Record<string, object>> = {
  [COMMAND]: decision,
  [FILE_CHANGE]: decision,
  'mcpServer/elicitation/request': { action: 'decline', content: null, _meta: null }
}
/** Ein Ordnerwerkzeug wies etwas ab, das das Profil nicht deckt: dasselbe wie bei Claude eine verweigerte Berechtigung. */
const forbiddenCall = v.object({
  type: v.literal('mcpToolCall'),
  server: v.string(),
  result: v.object({ structuredContent: v.object({ reason: v.picklist(FORBIDDEN_REASONS) }) })
})
const command = v.object({ type: v.literal('commandExecution') })
const turnRef = v.object({ threadId: v.string(), turnId: v.string() })

/** Der Turn ist zu Ende (`turn`), die Verbindung (`lost`), oder Codex nahm eine Shell, die das Profil nicht hat (`shell`). */
type WatchedEnd = 'turn' | 'lost' | 'shell'
type Connection = Pick<Rpc, 'send' | 'call'>

interface WatchedRights {
  /** Das Profil hat Codex' eigene Shell und schreibt in seiner Sandbox (`full`). */
  shell: boolean
  /** Nennt die Werkzeuge, mit denen der Turn schreibt, für den Namen ihres Servers; ohne sie liest er nur. */
  writeTools?: ((server: string) => string) | undefined
}

/** Codex erreichte den Dienst nicht: Verbindungsfehler ohne Antwort eines Servers. */
function offline(error: unknown): boolean {
  const failed = connectionError(error)
  return failed !== undefined && typeof failed.status !== 'number'
}

const failureOf = (error: unknown): TurnFailureReason => (offline(error) ? 'offline' : turnReason(classify(error)))

/**
 * Ohne Shell gilt eine Änderung mit `apply_patch` wie ein Werkzeug, das es nicht gibt: abgelehnt, und der Turn geht
 * weiter, wie bei Claude ohne Edit und Write (Codex kann `apply_patch` nicht abschalten). Einen Grund nimmt die Ablehnung
 * nicht an; darf der Turn schreiben, nennt darum vorher eine Nachricht an ihn die richtigen Werkzeuge (`turn/steer`).
 */
export function watchTurn(
  events: Pick<TurnEvents, 'emit' | 'text'>,
  now: () => number,
  { shell, writeTools }: WatchedRights
) {
  let rpc: Connection | undefined
  let told = false
  let threadId: string | undefined
  let folderServer: string | undefined
  let denied = false
  let last: string | undefined
  let turn: v.InferOutput<typeof finished> | undefined
  let until = 0
  let settle: (end: WatchedEnd) => void = () => undefined
  const ended = new Promise<WatchedEnd>((resolve) => {
    settle = resolve
  })
  const sum = { inputTokens: 0, outputTokens: 0 }
  const readers = new Map<string, (delta: string) => string>()

  /** Auch Anfragen von Unteragenten des Turns, die einen eigenen Thread haben. */
  function decline({ id, method, params }: Message): boolean {
    const result = DECLINED[method]
    if (!result && !method.endsWith('/requestApproval')) return false
    if (shell || method !== FILE_CHANGE) deny()
    else tell(params)
    return !!result && !!rpc?.send({ id, result })
  }
  /** Einmal je Turn; lehnt Codex die Nachricht ab, bleibt es bei der Ablehnung der Änderung. */
  function tell(params: unknown) {
    const turnOf = v.safeParse(turnRef, params)
    if (told || !turnOf.success || !writeTools || !folderServer) return
    told = true
    const input = [{ type: 'text', text: writeTools(folderServer) }]
    const { threadId: thread, turnId: expectedTurnId } = turnOf.output
    void rpc?.call('turn/steer', { threadId: thread, expectedTurnId, input }, true)
  }
  function deny() {
    if (!denied) events.emit({ kind: 'permission-required' })
    denied = true
  }

  function limits(params: unknown) {
    const read = v.safeParse(windows, params)
    if (!read.success) return
    const { primary, secondary } = read.output.rateLimits
    const full = [primary, secondary].flatMap((item) => (v.is(usedUp, item) ? [item.resetsAt * 1000] : []))
    until = Math.max(0, ...full)
  }

  function show(params: unknown) {
    const read = v.safeParse(delta, params)
    if (!read.success) return
    const { itemId, delta: text } = read.output
    const reader = readers.get(itemId) ?? readableText()
    readers.set(itemId, reader)
    events.text(reader(text))
  }

  function notice(method: string, params: Record<string, unknown>) {
    if (method === 'item/agentMessage/delta') return show(params)
    if (method === 'item/completed') {
      const { item } = params
      if (v.is(answer, item)) last = item.text
      else if (v.is(forbiddenCall, item) && item.server === folderServer) deny()
    } else if (method === 'thread/tokenUsage/updated') {
      const read = v.safeParse(usage, params['tokenUsage'])
      if (!read.success) return
      sum.inputTokens += read.output.last.inputTokens
      sum.outputTokens += read.output.last.outputTokens
    } else if (method === 'turn/completed') {
      const read = v.safeParse(finished, params['turn'])
      if (!read.success) return
      turn = read.output
      settle('turn')
    }
  }

  function limit(error: unknown): LimitReport | undefined {
    const at = now()
    if (!error) return { limited: false, at }
    // Nur das Kontingent sperrt das Konto; zu viele Anfragen auf einmal vergehen von selbst.
    if (asObject(error)['codexErrorInfo'] !== 'usageLimitExceeded') return undefined
    return { limited: true, at, ...(until > at && { until }) }
  }

  return {
    ended,
    observe(message: Message | null): boolean {
      if (!message) {
        settle('lost')
        return true
      }
      const { id, method, params } = message
      // Was hier niemand beantwortet, weist `rpc.ts` zurück; sonst wartete der Turn bis zu seiner Frist.
      if (!shell && (method === COMMAND || v.is(command, params['item']))) settle('shell')
      if (id !== undefined) return decline(message)
      if (method === 'account/rateLimits/updated') limits(params)
      else if (threadId !== undefined && params['threadId'] === threadId) notice(method, params)
      return true
    },
    /** Ab jetzt zählt nur dieser Thread; `folder` ist der Name des Servers der Ordnerwerkzeuge. */
    follow(thread: string, connection: Connection, folder: string | undefined) {
      threadId = thread
      folderServer = folder
      rpc = connection
    },
    /** Das Ende des Turns, nachdem `ended` `turn` gemeldet hat; `undefined`: unterbrochen. */
    outcome(): TurnEvent | undefined {
      if (!turn || turn.status === 'interrupted') return undefined
      if (sum.inputTokens || sum.outputTokens) events.emit({ kind: 'usage', ...sum })
      const reported = limit(turn.error)
      const known = reported && { limit: reported }
      if (turn.error || turn.status !== 'completed') return { kind: 'failure', reason: failureOf(turn.error), ...known }
      if (denied) return failure('permission-required')
      const decision = readDecision(last)
      return decision ? { kind: 'result', decision, ...known } : failure('invalid-result')
    }
  }
}
