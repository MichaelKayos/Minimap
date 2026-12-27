import * as v from 'valibot'
import type { NativeReply } from '../../ports/native-agent-provider'
import type { NativeReason } from '../../../shared/sessions/native-values'
import { asObject } from '../../../shared/util/as-object'
import type { Pipe } from './process'

const id = v.union([v.string(), v.pipe(v.number(), v.safeInteger())])
const notification = v.object({
  id: v.optional(id),
  method: v.string(),
  params: v.optional(v.record(v.string(), v.unknown()), {})
})
const response = v.object({ id: v.number(), result: v.optional(v.unknown()), error: v.optional(v.unknown()) })
export type Message = v.InferOutput<typeof notification>
type Response = NativeReply<unknown>
// Nur eine übernommene Anfrage darf auf die spätere Antwort des Laufs warten.
export type Observer = (message: Message | null) => boolean | undefined
const lost = { reason: 'connection-lost' } as const
/** Codex kennt zu einem Thread keinen Verlauf (gemessen mit 0.175.0, `research/codex-thread-profil.md`). */
const noRollout = v.object({ code: v.literal(-32600), message: v.pipe(v.string(), v.startsWith('no rollout found')) })

/** Ein Eintrag desselben Namens mit `url` im Projekt (`.codex/config.toml`): Codex mischt ihn dazu und startet nicht. */
const urlConflict = v.object({ message: v.pipe(v.string(), v.includes('url is not supported for stdio')) })
/** Der Nutzer hat den Thread archiviert; für einen Turn ist er so gut wie weg (gemessen mit 0.175.0). */
const archived = v.object({ code: v.literal(-32600), message: v.pipe(v.string(), v.regex(/^session \S+ is archived/)) })
/** Ein anderer Prozess schreibt schon in den Thread; Codex sperrt ihn selbst (gemessen mit 0.175.0). */
const activeWriter = v.object({ code: v.literal(-32600), message: v.pipe(v.string(), v.includes('active writer')) })
function resumeProblem(error: unknown): NativeReason | undefined {
  if (v.is(noRollout, error) || v.is(archived, error)) return 'missing'
  return v.is(activeWriter, error) ? 'busy' : undefined
}

/** Die Fehler, bei denen Codex die Antwort des Dienstes nennt; ohne Statuscode kam keine. */
const CONNECTION_ERRORS = [
  'httpConnectionFailed',
  'responseStreamConnectionFailed',
  'responseStreamDisconnected',
  'responseTooManyFailedAttempts'
]
/** Was ein Verbindungsfehler über den Dienst sagt; `undefined`, wenn es keiner ist. */
export function connectionError(error: unknown): { status: unknown } | undefined {
  const info = asObject(asObject(error)['codexErrorInfo'])
  const name = CONNECTION_ERRORS.find((key) => info[key] !== undefined)
  return name === undefined ? undefined : { status: asObject(info[name])['httpStatusCode'] }
}

export function classify(error: unknown): NativeReason {
  const info = asObject(error)['codexErrorInfo']
  const code = connectionError(error)?.status
  if (info === 'usageLimitExceeded' || info === 'rateLimitExceeded' || code === 429) return 'rate-limited'
  if (info === 'unauthorized' || code === 401) return 'expired'
  if (code === 403) return 'not-entitled'
  if (v.is(urlConflict, error)) return 'server-conflict'
  return 'failed'
}

/** So lange wartet Minimap auf eine Antwort, wenn der Aufrufer nichts anderes sagt. */
const ANSWER_MS = 18_000

export function createRpc(pipe: Pipe, observe: Observer) {
  let counter = 0
  let closed = false
  const pending = new Map<number, (reply: Response, error?: unknown) => void>()
  function close() {
    if (closed) return
    closed = true
    for (const finish of pending.values()) finish(lost)
    pending.clear()
    pipe.close()
    observe(null)
  }
  function send(body: unknown) {
    if (closed) return false
    try {
      pipe.send(JSON.stringify(body))
      return true
    } catch {
      close()
      return false
    }
  }
  /** `thread/resume` ergibt ohne Verlauf `missing`, auch archiviert, bei belegtem Thread `busy`, sonst den Grund aus `classify`. */
  function call(method: string, params: unknown, reading = false, limitMs = ANSWER_MS): Promise<Response> {
    if (closed) return Promise.resolve(lost)
    return new Promise((resolve) => {
      const id = ++counter
      const timer = setTimeout(() => {
        pending.delete(id)
        resolve({ reason: 'timeout' })
        if (!reading) close()
      }, limitMs)
      pending.set(id, (result, error) => {
        clearTimeout(timer)
        pending.delete(id)
        const problem = method === 'thread/resume' ? resumeProblem(error) : undefined
        resolve(problem ? { reason: problem } : result)
      })
      send({ id, method, params })
    })
  }
  function reject(id: string | number) {
    send({ id, error: { code: -32601, message: 'Unsupported' } })
  }
  function receive(line: string) {
    if (closed) return
    try {
      const value: unknown = JSON.parse(line)
      const message = v.safeParse(notification, value)
      if (message.success) {
        const handled = observe(message.output)
        if (!handled && message.output.id !== undefined) reject(message.output.id)
        return
      }
      const result = v.parse(response, value)
      const finish = pending.get(result.id)
      if (result.error !== undefined) finish?.({ reason: classify(result.error) }, result.error)
      else if (result.result !== undefined) finish?.({ value: result.result })
      else close()
    } catch {
      close()
    }
  }
  pipe.listen(receive, close)
  const inspect = (method: 'thread/list' | 'thread/read' | 'thread/turns/list', params: unknown) =>
    call(method, params, true)
  return {
    call,
    close,
    send,
    inspect,
    reject,
    exited: pipe.exited,
    markWriter: pipe.markWriter,
    minimap: pipe.minimap,
    claim: (thread: string) => !closed && pipe.claim(thread)
  }
}
export type Rpc = ReturnType<typeof createRpc>
