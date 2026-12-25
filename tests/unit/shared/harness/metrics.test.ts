import { it, expect } from 'vitest'
import { duration, failures, metrics, occupied, pricesFor, timings, totals } from '@src/shared/harness/metrics'
import { waterfall } from '@src/shared/harness/trace'
import { terminalTurns, type Turn } from '@src/shared/harness/turns'
import { BUILT_IN_PRICES } from '@src/shared/costs/prices'
const [original] = terminalTurns('session', 'claude', [{ kind: 'message', role: 'user', text: 'Frage' }])
const tool = { kind: 'tool' as const, name: 'Test', state: 'failed', at: 10, duration: 20, output: '' }
const turn: Turn = {
  ...original!,
  model: BUILT_IN_PRICES[0]!.model,
  at: 0,
  endedAt: 60,
  inputTokens: 10,
  outputTokens: 20,
  steps: [
    tool,
    { ...tool, at: 20, state: 'completed' },
    { ...tool, at: 25, kind: 'permission', state: 'deny', duration: 2 }
  ],
  meter: { calls: [{ model: 'demo', at: 1, duration: 9 }], models: [] }
}
it('zählt parallele Zeiten nur einmal und unterscheidet Freigabe und Wiederholung', () => {
  expect(
    occupied([
      [10, 30],
      [25, 26],
      [4, 14],
      [32, 33]
    ])
  ).toBe(27)
  expect(duration(turn)).toBe(60)
  expect(timings(turn)).toEqual({ tools: 30, wait: 2, model: 9 })
  expect(failures(turn)).toMatchObject({ failed: 1, denied: 1 })
  expect(failures(turn).recovered.has(1)).toBe(true)
  expect(waterfall(turn).map((s) => s.at)).toEqual([1, 10, 20, 25])
  expect(metrics(turn).elapsed).toBe(60)
})
it('verwechselt fehlende Werte nicht mit null und trennt Ein- und Ausgabe', () => {
  const table = { own: [], builtIn: BUILT_IN_PRICES }
  const money = pricesFor(turn, table)!
  expect(money.total).toBeGreaterThan(0)
  expect(money.total).toBeCloseTo(money.input + money.output)
  expect(pricesFor({ ...turn, provider: 'other' }, table)).toBeUndefined()
  expect(pricesFor({ ...turn, model: 'other' }, table)).toBeUndefined()
  expect(
    totals([
      turn,
      { ...turn, status: 'completed', metrics: { model: 'demo', failures: 0, cost: 0, tokens: 30, duration: 60 } }
    ])
  ).toMatchObject({ count: 2, done: 1, priced: 1, average: 60 })
})
