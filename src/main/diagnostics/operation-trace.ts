import { isPromise } from 'node:util/types'
import * as v from 'valibot'
import { observationSchema, type Observation } from '../../shared/diagnostics/observation'

type Outcome = Observation['outcome'] | 'failed' | 'aborted'
const outcomes: readonly Outcome[] = ['ok', 'unavailable', 'failed', 'aborted']

export interface Sample {
  source: string
  operation: string
  traceId: string
  requestId?: string
  timestamp: number
  spanId: number
  parentSpanId?: number
  started: number
  ended: number
  durationMs: number
  outcome: Outcome
  level: 'info' | 'warn'
}

interface Recorder {
  source: string
  accepts(operation: string): boolean
  requestId(): string | undefined
  now(): number
  wallTime(): number
  append(sample: Sample): void
  missing(): void
  release(): void
}

/** Nur die Diagnose darf ausfallen. Die fachliche Abfrage bleibt außerhalb dieser Grenze. */
function attempt<T>(read: () => T): T | undefined {
  try {
    return read()
  } catch {
    return undefined
  }
}

/** Auch ein synchrones Ergebnis bleibt synchron. Nur echte Promises werden beobachtet. */
export function observe<T>(run: () => T, close: (outcome: Outcome, value?: unknown) => void): T {
  const fail = (): void => close('failed')
  try {
    const value = run()
    if (isPromise(value)) {
      void attempt(() => value.then((result) => close('ok', result), fail))
    } else close('ok', value)
    return value
  } catch (error) {
    fail()
    throw error
  }
}

function timing(started: number | undefined, ended: number | undefined) {
  if (started === undefined || ended === undefined) return undefined
  const durationMs = ended - started
  return Number.isFinite(durationMs) && durationMs >= 0 ? { started, ended, durationMs } : undefined
}

function identity(recorder: Recorder) {
  const timestamp = recorder.wallTime()
  if (!Number.isSafeInteger(timestamp) || timestamp < 0) return undefined
  const requestId = recorder.requestId()
  return {
    source: recorder.source,
    traceId: crypto.randomUUID(),
    timestamp,
    ...(requestId !== undefined && /^[a-f0-9]{8}$/u.test(requestId) && { requestId })
  }
}

// Der bestehende Snapshot zeigt nur die drei freigegebenen Schritte, ohne Anfrage und Prozessuhr.
const projection = v.pipe(v.array(v.object(observationSchema.entries)), v.maxLength(3))
function project(samples: (Sample | undefined)[]): { observations?: Observation[] } {
  const parsed = v.safeParse(projection, samples)
  return parsed.success ? { observations: parsed.output } : {}
}

/** Ein Ablauf mit parallelen Schritten. Die Plätze entstehen in Startreihenfolge. */
export function startOperationTrace<Operation extends string>(recorder: Recorder | undefined, operation: Operation) {
  const origin = recorder && attempt(() => identity(recorder))
  const steps: (Sample | undefined)[] = []
  const pending = new Set<(outcome: Outcome) => void>()
  let finished = false

  function begin(name: Operation) {
    if (!recorder || finished || steps.length >= 32 || !recorder.accepts(name)) {
      recorder?.missing()
      return undefined
    }
    const spanId = steps.push(undefined)
    const started = attempt(recorder.now)
    const close = (outcome: Outcome): void => {
      if (!pending.delete(close)) return
      const times = timing(started, attempt(recorder.now))
      if (!origin || !times || !outcomes.includes(outcome)) {
        recorder.missing()
        return
      }
      const sample: Sample = {
        ...origin,
        operation: name,
        spanId,
        ...(spanId !== 1 && { parentSpanId: 1 }),
        ...times,
        outcome,
        level: outcome === 'ok' ? 'info' : 'warn'
      }
      steps[spanId - 1] = sample
      recorder.append(sample)
    }
    pending.add(close)
    return close
  }

  const root = begin(operation)

  function child<T>(name: Operation, run: () => T, classify?: (value: Awaited<T>) => Observation['outcome']): T {
    const close = begin(name)
    if (!close) return run()
    return observe(run, (outcome, value) => {
      if (finished) return
      if (outcome === 'failed' || !classify) close(outcome)
      else close(attempt(() => classify(value as Awaited<T>)) ?? 'unavailable')
    })
  }

  function finish(outcome: Outcome): { observations?: Observation[] } {
    if (finished || !recorder) return {}
    finished = true
    for (const close of pending) if (close !== root) close('aborted')
    root?.(outcome)
    recorder.release()
    return recorder.source === 'system-monitor' ? project(steps) : {}
  }
  return { child, finish }
}
