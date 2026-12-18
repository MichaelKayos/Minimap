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

export function classify(error: unknown): NativeReason {
  const info = asObject(error)['codexErrorInfo']
  const code = asObject(asObject(info)['httpConnectionFailed'])['httpStatusCode']
  if (info === 'usageLimitExceeded' || info === 'rateLimitExceeded' || code === 429) return 'rate-limited'
  if (info === 'unauthorized' || code === 401) return 'expired'
  if (code === 403) return 'not-entitled'
  return 'failed'
}

export function createRpc(pipe: Pipe, observe: Observer) {
  let counter = 0
  let closed = false
  const pending = new Map<number, (reply: Response) => void>()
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
  function call(method: string, params: unknown, reading = false): Promise<Response> {
    if (closed) return Promise.resolve(lost)
    return new Promise((resolve) => {
      const id = ++counter
      const timer = setTimeout(() => {
        pending.delete(id)
        resolve({ reason: 'timeout' })
        if (!reading) close()
      }, 18000)
      pending.set(id, (result) => {
        clearTimeout(timer)
        pending.delete(id)
        resolve(result)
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
      if (result.error !== undefined) finish?.({ reason: classify(result.error) })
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
    claim: (thread: string) => !closed && pipe.claim(thread)
  }
}
export type Rpc = ReturnType<typeof createRpc>
