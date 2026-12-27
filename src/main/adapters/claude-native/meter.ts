import * as v from 'valibot'
import { modelSpend, type RunMeter } from '../../../shared/sessions/native-meter'
import { identifier } from '../../../shared/sessions/native-values'
const start = v.object({ model: identifier })
const report = v.object({ modelUsage: v.record(v.string(), v.unknown()) })
const charge = v.object({ costUSD: v.number() })
function models(data: unknown) {
  const parsed = v.safeParse(report, data)
  if (!parsed.success) return []
  return Object.entries(parsed.output.modelUsage)
    .slice(0, 64)
    .flatMap(([model, raw]) => {
      if (!v.is(charge, raw)) return []
      const value = v.safeParse(modelSpend, { model, costUSD: raw.costUSD })
      return value.success ? [value.output] : []
    })
}
/** Nur explizite Anfangs- und Endsignale des Hauptaufrufs, ohne Nachrichteninhalt. */
export function createMeter() {
  const calls: RunMeter['calls'] = []
  let current: { model: string; at: number } | undefined
  return {
    observe(type: string, data: unknown) {
      if (type === 'message_start') {
        current = v.is(start, data) ? { model: data.model, at: Date.now() } : undefined
      }
      if (type === 'message_stop' && current) {
        if (calls.length < 150) calls.push({ ...current, duration: Math.max(0, Date.now() - current.at) })
        current = undefined
      }
    },
    report(data: unknown): RunMeter {
      return { calls, models: models(data) }
    }
  }
}
