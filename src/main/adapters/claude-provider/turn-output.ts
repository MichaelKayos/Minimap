import * as v from 'valibot'
import { turnDecisionSchema, type TurnEvent, type TurnFailureReason } from '../../../shared/agent-provider'
import { sessionIdSchema } from '../../../shared/brands'
import { stripVTControlCharacters } from '../../../shared/terminal/vt-control'
import type { ClaudePrintResult } from '../../ports/claude-cli'
import { TurnOutputBase } from '../turn-stream'

const counter = v.pipe(v.number(), v.integer(), v.minValue(0))
const envelope = v.object({ type: v.string(), subtype: v.optional(v.string()) })
const init = v.object({ session_id: sessionIdSchema })
const chunk = v.object({
  event: v.object({ delta: v.object({ type: v.literal('text_delta'), text: v.string() }) })
})
const finalResult = v.object({
  is_error: v.boolean(),
  session_id: sessionIdSchema,
  structured_output: v.optional(v.unknown()),
  permission_denials: v.optional(v.array(v.unknown()), []),
  errors: v.optional(v.array(v.string()), []),
  result: v.optional(v.string(), ''),
  usage: v.optional(v.object({ input_tokens: counter, output_tokens: counter }))
})
type PrintResultEvent = v.InferOutput<typeof finalResult>

const failure = (reason: TurnFailureReason): TurnEvent => ({ kind: 'failure', reason })

export class ClaudeTurnOutput extends TurnOutputBase {
  private final: PrintResultEvent | undefined

  read(chunk: string): void {
    this.reader.readJson(chunk, envelope, (header, value) => this.decode(header, value))
  }

  private decode(header: v.InferOutput<typeof envelope>, value: unknown): void {
    switch (header.type) {
      case 'system':
        if (header.subtype === 'init') this.initialize(value)
        break
      case 'stream_event':
        this.sawExecution = true
        this.delta(value)
        break
      case 'assistant':
      case 'user':
        this.sawExecution = true
        break
      case 'result':
        this.recordResult(value)
        break
    }
  }

  private recordResult(value: unknown): void {
    const result = v.safeParse(finalResult, value)
    if (!result.success || this.final) this.invalid = true
    else this.final = result.output
  }

  private initialize(value: unknown): void {
    const read = v.safeParse(init, value)
    if (!read.success || this.bound || read.output.session_id !== this.session.id) {
      this.invalid = true
      return
    }
    this.bound = true
    this.emit({ kind: 'session-bound', sessionId: read.output.session_id })
  }

  private delta(value: unknown): void {
    const read = v.safeParse(chunk, value)
    if (!read.success || this.invalid || !this.bound) return
    this.emitTextDelta(read.output.event.delta.text)
  }

  end(result: ClaudePrintResult): TurnEvent {
    this.reader.flushJson(envelope, (header, value) => this.decode(header, value))
    if ('reason' in result) return failure(result.reason === 'unsupported' ? 'not-installed' : result.reason)
    if (!this.matchesSession()) return failure('invalid-result')
    if (this.final?.permission_denials.length) {
      this.emit({ kind: 'permission-required' })
      return failure('permission-required')
    }
    if (result.exitCode !== 0 || this.final?.is_error) return this.exitFailure(result)
    return this.success()
  }

  private matchesSession(): boolean {
    return !this.invalid && !this.reader.invalid && (!this.final || this.final.session_id === this.session.id)
  }

  private success(): TurnEvent {
    if (!this.bound || !this.final) return failure('invalid-result')
    const decision = v.safeParse(turnDecisionSchema, this.final.structured_output)
    if (!decision.success) return failure('invalid-result')
    const usage = this.final.usage
    if (usage) this.emit({ kind: 'usage', inputTokens: usage.input_tokens, outputTokens: usage.output_tokens })
    return { kind: 'result', decision: decision.output }
  }

  private exitFailure(result: Extract<ClaudePrintResult, { exitCode: number }>): TurnEvent {
    const diagnostic = stripVTControlCharacters([result.stderr, this.reader.diagnostic].join('\n'))
    if (result.exitCode === 1 && this.sessionMissing(diagnostic)) return failure('session-not-found')
    const failed = [diagnostic, ...(this.final?.errors ?? []), this.final?.result].join('\n')
    const reason = serviceFailure(failed) ?? (this.sawExecution || this.bound ? 'unclear' : 'failed')
    return failure(reason)
  }

  private sessionMissing(diagnostic: string): boolean {
    if (this.session.kind !== 'resume' || this.bound || this.sawExecution || this.final) return false
    return diagnostic
      .split(/\r?\n/)
      .some((line) => line.trim() === 'No conversation found with session ID: ' + this.session.id)
  }
}

function serviceFailure(failed: string): TurnFailureReason | undefined {
  if (/not logged in|please run \/login|login expired/i.test(failed)) return 'signed-out'
  if (/\b429\b|rate.limit(?:ed| exceeded| reached)/i.test(failed)) return 'rate-limited'
  if (/ENOTFOUND|ECONNREFUSED|EAI_AGAIN|could not connect|unable to connect|network is unreachable/i.test(failed))
    return 'offline'
  return undefined
}
