import { claudeLimit } from '../provider-quota'
import { createMeter } from './meter'
import * as v from 'valibot'
import { parsedJson } from '../../../shared/workflow/repo-config'
import type { SessionId } from '../../../shared/brands'
import { isCallStop } from '../../../shared/cli-calls/types'
import type { NativePrintResult } from './request'
import type { NativeReason } from '../../../shared/sessions/native-values'
import { activities, type OutputHooks } from './activities'
import { messages } from './messages'
import { contextUsage } from './context-usage'

const lineLimit = 512 * 1024
const replyLimit = 256 * 1024
const header = v.object({ type: v.string(), subtype: v.optional(v.string()), session_id: v.optional(v.string()) })
const tokens = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const final = v.object({
  modelUsage: v.optional(v.unknown()),
  is_error: v.boolean(),
  usage: v.optional(v.fallback(v.optional(v.object({ input_tokens: tokens, output_tokens: tokens })), undefined)),
  total_cost_usd: v.optional(v.fallback(v.optional(v.pipe(v.number(), v.finite(), v.minValue(0))), undefined)),
  error: v.optional(v.unknown()),
  subtype: v.string(),
  result: v.optional(v.string()),
  permission_denials: v.optional(v.array(v.unknown()), [])
})
type Outcome =
  | { kind: 'completed' }
  | { kind: 'interrupted' }
  | { kind: 'connection-lost' }
  | { kind: 'failed'; reason: NativeReason; reusable: boolean; until?: number }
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
  let limit: ReturnType<typeof claudeLimit>
  let streamed = 0
  const actions = activities(extra)
  const meter = createMeter()
  const context = contextUsage(extra?.usage, extra?.compacted, meter.observe)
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
    extra?.initialized()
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
  /** Die jüngste Meldung gilt: Lief der Turn danach weiter, hebt sie eine Ablehnung auf (mehrere-konten/10). */
  function quota(data: unknown) {
    limit = claudeLimit(data) ?? limit
    extra?.quota?.(data)
  }
  function parse(line: string) {
    const data = parsedJson(line)
    const read = v.safeParse(header, data)
    if (!read.success) return invalidate()
    const { type, subtype, session_id } = read.output
    if (session_id !== undefined && session_id !== id) return invalidate()
    if (type === 'control_request' || type === 'control_cancel_request')
      return extra ? extra.control(data) : invalidate()
    if (type === 'system') return system(data, subtype, session_id)
    if (type === 'rate_limit_event' && bound) return quota(data)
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
    return isCallStop(reason) ? { kind: 'failed', reason, reusable: true } : lost
  }
  function confirmed(response: v.InferOutput<typeof final>, exitCode: number): Outcome {
    if (response.usage)
      extra?.consumption?.(
        response.usage.input_tokens,
        response.usage.output_tokens,
        response.total_cost_usd,
        meter.report(response)
      )
    if (denied(response.permission_denials)) return { kind: 'failed', reason: 'permission-required', reusable: !!extra }
    // Nach dem Limit eines einzelnen Modells kann der Turn mit einem anderen gelungen sein.
    if (response.is_error || (limit?.limited && !limit.model)) return failed(response)
    if (exitCode !== 0 || response.subtype !== 'success') return lost
    if (!content.answered() && response.result) delta(response.result)
    return (streamed || actions.last()) && !invalid ? { kind: 'completed' } : lost
  }
  /** Eine Ablehnung wegen des Limits ist der Grund, auch wenn das Ergebnis ihn nicht nennt. */
  function failed(response: v.InferOutput<typeof final>): Outcome {
    const reason = limit?.limited ? 'rate-limited' : failure(response)
    return { kind: 'failed', reason, reusable: true, ...(limit?.until !== undefined && { until: limit.until }) }
  }
  function denied(denials: unknown[]) {
    return actions.last() === 'declined' || (denials.length > 0 && actions.last() !== 'completed')
  }
  return { read, end }
}
