/**
 * Gemeinsame Hilfen für Turn-Streams und Session-Lesezugriffe der AgentProvider-Adapter
 * (`claude-provider` und `gemini-provider`).
 */
import * as v from 'valibot'
import { failureOf } from '../../shared/failure'
import type { TurnEvent } from '../../shared/agent-provider'
import type { SessionId } from '../../shared/brands'
import { parsedJson } from '../../shared/workflow/repo-config'
import type { AgentSessions, SessionResult } from '../ports/agent-provider'
import type { LocatedSession, SessionMetadata } from '../ports/agent-session-data'

const MAX_PROMPT_BYTES = 64 * 1024
const MAX_LINE_BYTES = 512 * 1024
const MAX_TEXT_CHARS = 64 * 1024
const MAX_DIAGNOSTIC_CHARS = 8192

export const DECISION_JSON = JSON.stringify({
  type: 'object',
  properties: {
    kind: { enum: ['reply', 'no_reply', 'delegate', 'request_human'] },
    body: { type: 'string', maxLength: 60000 },
    targets: {
      type: 'array',
      minItems: 2,
      maxItems: 99,
      items: { type: 'string', pattern: '^agent:[a-z0-9]+(?:-[a-z0-9]+)*$' }
    },
    target: { type: 'string', pattern: '^agent:[a-z0-9]+(?:-[a-z0-9]+)*$' }
  },
  required: ['kind'],
  additionalProperties: false
})

const PROVIDER_CONTEXT = [
  'Return a structured decision: reply, no_reply, delegate, or request_human.',
  'reply and request_human require a body. delegate requires a body and a target from the allowed recipients.'
].join(' ')

export function formatTurnPrompt(prompt: string, maxBytes = MAX_PROMPT_BYTES): string {
  return Buffer.from(PROVIDER_CONTEXT + '\n\n' + prompt, 'utf8')
    .subarray(0, maxBytes)
    .toString('utf8')
}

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

export class TurnOutputBase {
  protected readonly reader = new TurnLineReader()
  protected sawExecution = false
  protected bound = false
  protected invalid = false
  private emittedText = 0

  protected readonly session: { kind: 'new' | 'resume'; id: SessionId }
  protected readonly emit: (event: TurnEvent) => void

  constructor(session: { kind: 'new' | 'resume'; id: SessionId }, emit: (event: TurnEvent) => void) {
    this.session = session
    this.emit = emit
  }

  protected emitTextDelta(delta: string): void {
    const text = delta.slice(0, MAX_TEXT_CHARS - this.emittedText)
    this.emittedText += text.length
    if (text) this.emit({ kind: 'text-delta', text })
  }
}

export async function* streamTurnEvents(
  signal: AbortSignal,
  run: (combinedSignal: AbortSignal, emit: (event: TurnEvent) => void) => Promise<TurnEvent>
): AsyncGenerator<TurnEvent> {
  const events: TurnEvent[] = []
  const stop = new AbortController()
  let wake: (() => void) | undefined
  const emit = (event: TurnEvent) => {
    events.push(event)
    wake?.()
  }
  const finished = run(AbortSignal.any([signal, stop.signal]), emit)
    .catch((): TurnEvent => ({ kind: 'failure', reason: 'unclear' }))
    .then((terminal) => {
      emit(terminal)
    })

  try {
    for (;;) {
      const event = events.shift()
      if (!event) {
        await new Promise<void>((ready) => {
          wake = ready
        })
        continue
      }
      yield event
      if (event.kind === 'result' || event.kind === 'failure') break
    }
  } finally {
    stop.abort()
    await finished
  }
}

export async function fromSession<T>(run: () => Promise<T>): Promise<SessionResult<T>> {
  try {
    return { ok: true, value: await run() }
  } catch (error) {
    return { ok: false, failure: failureOf(error) }
  }
}

export function sessionReadSupport(
  listSessions: () => Promise<LocatedSession[]>,
  probes: AgentSessions['probes'],
  metadata: SessionMetadata
): Pick<AgentSessions, 'listSessions' | 'historyOf' | 'probes' | 'metadata'> {
  return {
    listSessions: () => fromSession(listSessions),
    historyOf: (index, ...args) => fromSession(() => index.historyOf(...args)),
    probes: {
      probeList: () => probes.probeList(),
      probeAttach: () => probes.probeAttach(),
      version: () => probes.version()
    },
    metadata
  }
}
