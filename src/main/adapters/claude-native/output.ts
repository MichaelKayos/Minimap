import * as v from 'valibot'
import { parsedJson } from '../../../shared/workflow/repo-config'
import type { SessionId } from '../../../shared/brands'
import { isCliCallStop } from '../../../shared/cli-calls/types'
import type { NativePrintResult } from './request'
import type { NativeReason } from '../../../shared/sessions/native-values'
import { INTERACTIONS_SERVER } from '../../../shared/interactions/mcp'
import { activities, type OutputHooks } from './activities'
import { messages } from './messages'
import { contextUsage } from './context-usage'

const lineLimit = 512 * 1024
const replyLimit = 256 * 1024
const header = v.object({ type: v.string(), subtype: v.optional(v.string()), session_id: v.optional(v.string()) })
const final = v.object({
  is_error: v.boolean(),
  error: v.optional(v.unknown()),
  subtype: v.string(),
  result: v.optional(v.string()),
  permission_denials: v.optional(v.array(v.unknown()), [])
})
/** Die Antwort der CLI auf `mcp_set_servers` (`request_id` ist der Name des Servers, `serversRequest`). */
const serversReply = v.object({
  response: v.object({ subtype: v.string(), request_id: v.literal(INTERACTIONS_SERVER) })
})
/** Das init nennt alle Server; zählt nur unserer mit Status `connected`, ein anderer (etwa `failed`) als fehlend. */
const initServers = v.object({ mcp_servers: v.array(v.object({ name: v.string(), status: v.string() })) })
type Outcome =
  | { kind: 'completed' }
  | { kind: 'interrupted' }
  | { kind: 'connection-lost' }
  | { kind: 'failed'; reason: NativeReason; reusable: boolean }
const lost = { kind: 'connection-lost' } as const

function failure(result: v.InferOutput<typeof final>): NativeReason {
  if (result.result?.trim() === 'Failed to authenticate: OAuth session expired and could not be refreshed')
    return 'expired'
  if (result.error === 'authentication_failed') return 'signed-out'
  if (
    result.error === 'rate_limit' ||
    result.error === 'billing_error' ||
    /^(?:You've hit your limit|API Error: 429\b)/.test(result.result?.trim() ?? '')
  )
    return 'rate-limited'
  return 'failed'
}
/** Ein Parser je Prozess. Erst eine bestätigte Bindung erlaubt Text, erst das Prozessende einen Abschluss. */
export function readOutput(id: SessionId, send: (text: string) => void, stop: () => void, extra?: OutputHooks) {
  let pending = ''
  let bound = false
  let invalid = false
  let finalResult: v.InferOutput<typeof final> | undefined
  let length = 0
  let count = 0
  let streamed = 0
  const actions = activities(extra)
  const context = contextUsage(extra?.usage, extra?.compacted)
  let pondered = 0
  const content = messages(actions, delta, context, reasoning)

  function invalidate() {
    invalid = true
    stop()
  }
  function delta(text: string) {
    if (!text) return
    streamed += text.length
    if (streamed > replyLimit) return invalidate()
    for (let i = 0; i < text.length; i += 100000) send(text.slice(i, i + 100000))
  }
  /** Dieselbe Grenze wie der Antworttext; darüber hinaus fällt die Überlegung weg, der Lauf geht weiter. */
  function reasoning(text: string, redacted?: true) {
    const hook = extra?.reasoning
    if (!hook) return
    if (!text) return redacted ? hook('', true) : hook('')
    const kept = text.slice(0, Math.max(0, replyLimit - pondered))
    pondered += kept.length
    for (let i = 0; i < kept.length; i += 100000) hook(kept.slice(i, i + 100000))
  }
  function initialize(data: unknown, key: string | undefined) {
    if (bound || key !== id || !actions.initialize(data)) return invalidate()
    bound = true
    // Ein vorbereiteter Lauf ohne Server läuft weiter, aber nicht mehr still (Ticket 05, 10).
    if (extra?.interactions) extra.servers?.(serverOf(data) ? 'connected' : 'missing')
    extra?.initialized()
  }
  const serverOf = (data: unknown) => {
    const read = v.safeParse(initServers, data)
    return (
      read.success &&
      read.output.mcp_servers.some(({ name, status }) => name === INTERACTIONS_SERVER && status === 'connected')
    )
  }
  /** Eine Fehlerantwort auf `mcp_set_servers`; jede andere Antwort ändert nichts. */
  function reply(data: unknown) {
    const read = v.safeParse(serversReply, data)
    if (extra?.interactions && read.success && read.output.response.subtype === 'error') extra.servers?.('refused')
  }
  function finish(data: unknown) {
    const result = v.safeParse(final, data)
    if (!result.success) return invalidate()
    finalResult = result.output
    extra?.result?.()
    if (!actions.settle(finalResult.permission_denials, finalResult.is_error)) return invalidate()
    context.result(data)
  }
  function payload(data: unknown, type: string) {
    if (type === 'result') return finish(data)
    const accepted = type === 'stream_event' ? content.stream(data) : content.accept(data, type === 'user')
    if (!accepted) invalidate()
  }
  function system(data: unknown, subtype: string | undefined, key: string | undefined) {
    if (subtype === 'init') return initialize(data, key)
    if (!bound || finalResult || key !== id) return
    if (subtype === 'permission_denied') actions.denied(data)
    if (subtype === 'compact_boundary') context.compact(data)
  }
  function parse(line: string) {
    const data = parsedJson(line)
    const read = v.safeParse(header, data)
    if (!read.success) return invalidate()
    const { type, subtype, session_id } = read.output
    if (session_id !== undefined && session_id !== id) return invalidate()
    if (type === 'control_request' || type === 'control_cancel_request')
      return extra ? extra.control(data) : invalidate()
    if (type === 'control_response') return reply(data)
    if (type === 'system') return system(data, subtype, session_id)
    if (type === 'rate_limit_event' && bound) return extra?.quota?.(data)
    if (!['stream_event', 'assistant', 'user', 'result'].includes(type)) return
    if (!bound || finalResult || session_id !== id) return invalidate()
    payload(data, type)
  }
  function read(part: string) {
    if (invalid) return
    length += part.length
    if (length > 8 * 1024 * 1024) return invalidate()
    const lines = (pending + part).split('\n')
    pending = lines.pop() ?? ''
    if (pending.length > lineLimit) return invalidate()
    for (const line of lines) {
      if (invalid) return
      if (line.length > lineLimit || ++count > 50000) return invalidate()
      if (line.trim()) parse(line)
    }
  }
  function end(result: NativePrintResult): Outcome {
    if (actions.blocked() && 'reason' in result && result.reason === 'canceled') {
      return { kind: 'failed', reason: 'permission-required', reusable: true }
    }
    if (invalid) return lost
    if ('reason' in result) return stopped(result.reason)
    if (pending) read('\n')
    if (invalid || !finalResult) return lost
    return confirmed(finalResult, result.exitCode)
  }
  /** Ohne Ausgabe beendet; ein Grund des Startdiensts (cli-aufrufe/08): Es lief nichts, nach einer Änderung wiederholbar. */
  function stopped(reason: Extract<NativePrintResult, { reason: unknown }>['reason']): Outcome {
    if (reason === 'canceled') return { kind: 'interrupted' }
    return isCliCallStop(reason) ? { kind: 'failed', reason, reusable: true } : lost
  }
  function confirmed(response: v.InferOutput<typeof final>, exitCode: number): Outcome {
    if (denied(response.permission_denials)) return { kind: 'failed', reason: 'permission-required', reusable: !!extra }
    if (response.is_error) {
      return { kind: 'failed', reason: failure(response), reusable: true }
    }
    if (exitCode !== 0 || response.subtype !== 'success') return lost
    if (!content.answered() && response.result) delta(response.result)
    return (streamed || actions.last()) && !invalid ? { kind: 'completed' } : lost
  }
  function denied(denials: unknown[]) {
    return actions.last() === 'declined' || (denials.length > 0 && actions.last() !== 'completed')
  }
  return { read, end }
}
