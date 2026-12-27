import type { MonitorSnapshot } from '../../../shared/system-monitor/snapshot'

type Steps = NonNullable<MonitorSnapshot['observations']>
type Step = Steps[number]
const operations = ['measure', 'processTrees', 'systemList'] as const

interface Tick {
  at: number
  instance: number | undefined
  steps: Steps
}

export interface TraceHistory {
  ticks: Tick[]
  dropped: number
}

interface Filter {
  source: number
  seconds: number
  result: Step['outcome'] | ''
}

export function appendTrace(
  history: TraceHistory,
  observations: MonitorSnapshot['observations'],
  at: number,
  instance?: number
): TraceHistory {
  const ticks = [{ at, steps: observations ?? [], instance }, ...history.ticks].filter((tick) => at - tick.at <= 60_000)
  return { ticks: ticks.slice(0, 31), dropped: history.dropped + ticks.slice(31).flatMap((tick) => tick.steps).length }
}

// Jeder Takt führt genau diese drei Operationen aus, auch bei ausgefallener Diagnose.
function aggregate(operation: Step['operation'], steps: Steps, expected: number) {
  const rows = steps.filter((step) => step.operation === operation)
  const measured = rows.length
  const count = Math.max(expected, measured)
  return {
    operation,
    count,
    measured,
    missing: count - measured,
    errors: rows.filter((row) => row.outcome === 'unavailable').length,
    mean: measured ? rows.reduce((sum, row) => sum + row.durationMs, 0) / measured : undefined
  }
}

export function traceView(history: TraceHistory, filter: Filter) {
  const now = history.ticks[0]?.at ?? 0
  const period = history.ticks.filter((tick) => now - tick.at <= filter.seconds * 1000)
  const ticks = period.filter((tick) => !filter.source || tick.instance === filter.source)
  const steps = ticks
    .flatMap((tick) => tick.steps.map((step) => ({ ...step, instance: tick.instance })))
    .filter((step) => !filter.result || step.outcome === filter.result)
  const stats = operations.map((operation) => aggregate(operation, steps, filter.result ? 0 : ticks.length))
  const missing = period.reduce((total, tick) => total + operations.length - tick.steps.length, 0)
  const traces = [...new Map(steps.map((step) => [step.traceId, step])).values()]
  const sources = new Set(history.ticks.flatMap((tick) => (tick.instance ? [tick.instance] : [])))
  if (filter.source) sources.add(filter.source)
  return { stats, traces, sources: [...sources].sort((a, b) => a - b), active: history.ticks[0]?.instance, missing }
}

export function traceDetails(history: TraceHistory, id: string) {
  const rows = history.ticks.find((tick) => tick.steps[0]?.traceId === id)?.steps ?? []
  return rows.map((step) => ({
    ...step,
    parent: rows.find((row) => row.spanId === step.parentSpanId)?.operation,
    children: rows.filter((row) => row.parentSpanId === step.spanId).map((row) => row.operation)
  }))
}
