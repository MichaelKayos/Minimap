import * as v from 'valibot'
import { callRefusalReason, type TurnEvent, type TurnInput } from '../../shared/agent-provider'
import { isStartRefusal, type PerCall } from '../../shared/cli-calls/types'
import type { AgentCliOptions, AgentCliResult, CliCalls } from '../ports/agent-cli'
import type { SessionId } from '../../shared/brands'
import { parsedJson } from '../../shared/workflow/repo-config'
import { failure, turnEvents } from './turn-events'

const MAX_LINE_BYTES = 512 * 1024
const MAX_DIAGNOSTIC_CHARS = 8192

class TurnLineReader {
  private remaining = ''
  private diagnosticText = ''
  private oversized = false

  get invalid(): boolean {
    return this.oversized
  }

  get diagnostic(): string {
    return this.diagnosticText
  }

  private rememberDiagnostic(line: string): void {
    this.diagnosticText = (this.diagnosticText + line + '\n').slice(-MAX_DIAGNOSTIC_CHARS)
  }

  readJson<Schema extends v.GenericSchema>(
    chunk: string,
    schema: Schema,
    onMatch: (header: v.InferOutput<Schema>, value: unknown) => void
  ): void {
    this.read(chunk, (line) => this.decodeLine(line, schema, onMatch))
  }

  flushJson<Schema extends v.GenericSchema>(
    schema: Schema,
    onMatch: (header: v.InferOutput<Schema>, value: unknown) => void
  ): void {
    this.flush((line) => this.decodeLine(line, schema, onMatch))
  }

  private decodeLine<Schema extends v.GenericSchema>(
    line: string,
    schema: Schema,
    onMatch: (header: v.InferOutput<Schema>, value: unknown) => void
  ): void {
    const value = parsedJson(line)
    const header = v.safeParse(schema, value)
    if (!header.success) {
      this.rememberDiagnostic(line)
      return
    }
    onMatch(header.output, value)
  }

  private read(chunk: string, onLine: (line: string) => void): void {
    const lines = (this.remaining + chunk).split('\n')
    this.remaining = lines.pop() ?? ''
    if (this.remaining.length > MAX_LINE_BYTES) {
      this.oversized = true
      this.remaining = ''
    }
    for (const raw of lines) this.dispatch(raw.trim(), onLine)
  }

  private flush(onLine: (line: string) => void): void {
    this.dispatch(this.remaining.trim(), onLine)
    this.remaining = ''
  }

  private dispatch(line: string, onLine: (line: string) => void): void {
    if (!line) return
    if (line.length > MAX_LINE_BYTES) {
      this.oversized = true
      return
    }
    onLine(line)
  }
}

const counter = v.pipe(v.number(), v.integer(), v.minValue(0))
export const usageSchema = v.object({ input_tokens: counter, output_tokens: counter })
export type TurnExit = Extract<AgentCliResult, { exitCode: number }>

export abstract class TurnOutputBase<Schema extends v.GenericSchema> {
  protected abstract readonly envelope: Schema
  protected abstract decode(header: v.InferOutput<Schema>, value: unknown): void
  protected abstract finish(result: TurnExit): TurnEvent
  protected readonly reader = new TurnLineReader()
  protected sawExecution = false
  private binding?: SessionId
  protected get bound(): boolean {
    return this.binding !== undefined
  }
  protected invalid = false

  protected readonly session: TurnInput['session']
  private readonly events = turnEvents()
  private readonly input: TurnInput

  constructor(input: TurnInput) {
    this.input = input
    this.session = input.session
  }

  protected emit(event: TurnEvent): void {
    this.events.emit(event)
  }

  /** Ein Ausgabestrom je Aufruf. Auch das Ende der Iteration beendet den Prozess. */
  streamCliTurn(
    calls: Pick<CliCalls, 'start'>,
    request: PerCall,
    signal: AbortSignal,
    mayStart?: AgentCliOptions['mayStart']
  ): AsyncGenerator<TurnEvent> {
    const { cwd, deadline } = this.input
    return this.events.stream(
      (stopped) => this.execute(calls, request, { cwd, deadline, signal: stopped, ...(mayStart && { mayStart }) }),
      signal
    )
  }

  protected abstract readonly path: 'claude.turn' | 'antigravity.turn'

  private async execute(
    calls: Pick<CliCalls, 'start'>,
    request: PerCall,
    options: AgentCliOptions
  ): Promise<TurnEvent> {
    const result = await calls.start(this.path, request, options, (chunk) =>
      this.reader.readJson(chunk, this.envelope, (header, value) => this.decode(header, value))
    )
    if (isStartRefusal(result)) return failure(callRefusalReason(result.reason))
    this.reader.flushJson(this.envelope, (header, value) => this.decode(header, value))
    if ('reason' in result) return failure(result.reason === 'unsupported' ? 'not-installed' : result.reason)
    if (this.invalid || this.reader.invalid) return failure('invalid-result')
    return this.finish(result)
  }

  protected bind(id: SessionId): void {
    if (this.bound || !this.matchesSession(id)) {
      this.invalid = true
      return
    }
    this.binding = id
    this.emit({ kind: 'session-bound', sessionId: id })
  }

  // Bei neuen Gesprächen kann der Anbieter die ID vergeben. Danach bleibt die Bindung fest.
  protected matchesSession(id: SessionId | undefined): boolean {
    const expected = this.binding ?? (this.session.kind === 'resume' ? this.session.id : undefined)
    return id === undefined || expected === undefined || id === expected
  }

  protected emitUsage(usage: v.InferOutput<typeof usageSchema> | undefined): void {
    if (usage) this.emit({ kind: 'usage', inputTokens: usage.input_tokens, outputTokens: usage.output_tokens })
  }

  protected emitTextDelta(delta: string): void {
    this.events.text(delta)
  }
}
