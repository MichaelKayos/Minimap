import type { Turn } from '../../../../shared/harness/turns'
export function clockTime(at: number | null | undefined, locale: string) {
  return at == null
    ? ''
    : new Date(at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}
export function formatElapsed(ms: number, locale: string, c: { ms: string; seconds: string }) {
  const value = ms < 1000 ? ms : ms / 1000
  return value.toLocaleString(locale, { maximumFractionDigits: 3 }) + ' ' + (ms < 1000 ? c.ms : c.seconds)
}
export function timeSpan(turn: Turn) {
  const times = turn.steps.flatMap((step) => (step.at == null ? [] : [step.at, step.at + (step.duration ?? 0)]))
  for (const call of turn.meter?.calls ?? []) times.push(call.at, call.at + call.duration)
  if (turn.at != null) times.push(turn.at)
  if (turn.endedAt != null) times.push(turn.endedAt)
  if (turn.sampledAt != null) times.push(turn.sampledAt)
  if (!times.length) return { start: null, span: 0 }
  const start = Math.min(...times)
  return { start, span: Math.max(...times) - start }
}
