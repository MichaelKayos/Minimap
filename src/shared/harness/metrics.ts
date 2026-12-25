import { isClaudeInstance } from '../accounts/instance'
import type { Turn, TurnRow } from './turns'
import { estimateCost, findPrice, type PriceTable } from '../costs/estimate'
import { noTokens } from '../claude-data/usage-sums'
type Step = Turn['steps'][number]
export function duration(turn: Turn) {
  const end = turn.endedAt ?? turn.sampledAt
  return turn.at != null && end != null && end >= turn.at ? end - turn.at : undefined
}
export function measured(step: Step, turn: Turn) {
  if (step.duration != null) return step.duration
  if (turn.sampledAt == null || step.at == null || !['running', 'pending'].includes(step.state)) return undefined
  return Math.max(0, turn.sampledAt - step.at)
}
/** Überlappende Aufrufe nur einmal zählen. Lücken sind keine belegte Modellzeit. */
export function occupied(ranges: [number, number][]) {
  let end = 0,
    total = 0
  for (const [a, b] of ranges.toSorted((x, y) => x[0] - y[0])) {
    total += Math.max(0, b - Math.max(a, end))
    end = Math.max(end, b)
  }
  return total
}
function ranges(turn: Turn, kind: Step['kind']) {
  return turn.steps.flatMap((step): [number, number][] => {
    const ms = measured(step, turn)
    if (step.kind !== kind || step.at == null || ms == null) return []
    return [[step.at, step.at + ms]]
  })
}
export function timings(turn: Turn) {
  const tools = ranges(turn, 'tool')
  const waits = ranges(turn, 'permission')
  const calls = (turn.meter?.calls ?? []).map(({ at, duration }): [number, number] => [at, at + duration])
  return {
    tools: tools.length ? occupied(tools) : undefined,
    wait: waits.length ? occupied(waits) : undefined,
    model: calls.length ? occupied(calls) : undefined
  }
}
export function pricesFor(turn: Turn, prices?: PriceTable) {
  if (!prices || !isClaudeInstance(turn.provider) || turn.inputTokens == null || turn.outputTokens == null) return
  const entry = findPrice(prices, turn.model, 'anthropic')
  const input = estimateCost({ ...noTokens(), input: turn.inputTokens }, entry)
  const output = estimateCost({ ...noTokens(), output: turn.outputTokens }, entry)
  if (input.kind === 'estimated' && output.kind === 'estimated')
    return { input: input.usd, output: output.usd, total: input.usd + output.usd }
}
export function failures(turn: Turn) {
  const open = new Map<string, number>()
  const attempts = new Set<number>()
  const recovered = new Set<number>()
  turn.steps.forEach((s, i) => {
    if (
      s.kind !== 'tool' ||
      s.state === 'proposal' ||
      s.name.includes('•••') ||
      s.name.length >= 512 ||
      s.action === s.name
    )
      return
    const identity = JSON.stringify([s.action, s.name])
    const previous = open.get(identity)
    if (previous != null && s.name) {
      attempts.add(i)
      if (s.state === 'completed') {
        recovered.add(i)
        open.delete(identity)
      }
    }
    if (s.state === 'failed') open.set(identity, i)
  })
  return {
    attempts,
    recovered,
    failed: turn.steps.filter((s) => s.state === 'failed').length,
    denied: turn.steps.filter((s) => s.state === 'deny' || s.state === 'declined').length
  }
}
export function metrics(turn: Turn) {
  const verified = turn.changes?.filter((change) => change.verified) ?? []
  return {
    elapsed: duration(turn),
    tools: turn.tools,
    failed: failures(turn).failed,
    files: verified.length,
    added: verified.reduce((n, f) => n + f.added, 0),
    removed: verified.reduce((n, f) => n + f.removed, 0)
  }
}
export function totals(rows: TurnRow[]) {
  const known = rows.flatMap((row) => (row.metrics?.cost == null ? [] : [row.metrics.cost]))
  const durations = rows.flatMap((row) => (row.metrics?.duration == null ? [] : [row.metrics.duration]))
  return {
    count: rows.length,
    done: rows.filter((r) => r.status === 'completed').length,
    priced: known.length,
    cost: known.reduce((sum, n) => sum + n, 0),
    average: durations.length ? Math.round(durations.reduce((sum, n) => sum + n, 0) / durations.length) : undefined
  }
}
