import { expect, it } from 'vitest'
import { appendTrace, traceView, type TraceHistory } from '@src/renderer/src/system-monitor/trace-history'

const first = {
  source: 'system-monitor',
  traceId: '801dfa32-9122-48cb-a255-5ada8c402517',
  operation: 'measure',
  spanId: 1,
  timestamp: 1000,
  durationMs: 0,
  outcome: 'ok',
  level: 'info'
} as const
const second = {
  ...first,
  traceId: '801dfa32-9122-48cb-a255-5ada8c402518',
  durationMs: 8,
  outcome: 'unavailable',
  level: 'warn'
} as const
const empty: TraceHistory = { ticks: [], dropped: 0 }
const all = { source: 0, seconds: 60, result: '' } as const

it('begrenzt Takte und filtert nach Zeit und Instanz auch bei gleichem Namen', () => {
  let history = appendTrace(empty, [first], 1, 1)
  history = appendTrace(history, [second], 12_000, 2)
  expect(traceView(history, { ...all, seconds: 10 }).traces.map((row) => row.traceId)).toEqual([second.traceId])
  expect(traceView(history, { ...all, source: 1 }).traces.map((row) => row.traceId)).toEqual([first.traceId])
  for (let i = 0; i < 30; i++) history = appendTrace(history, [second], 12_001 + i, 2)
  expect(history.dropped).toBe(1)
  expect(appendTrace(history, undefined, 80_000).ticks).toHaveLength(1)
  expect(empty).toEqual({ ticks: [], dropped: 0 })
})

it('ordnet Messlücken nur dem laufenden Abo zu', () => {
  const known = appendTrace(appendTrace(empty, undefined, 1, 1), [first], 2, 1)
  const next = appendTrace(known, undefined, 3)
  expect(traceView(next, { ...all, source: 1 }).stats[0]).toMatchObject({ count: 2, missing: 1, mean: 0 })
  expect(traceView(next, all).stats[0]).toMatchObject({ count: 3, missing: 2 })
})

it('trennt eine fehlende Probe von null Millisekunden und einem gemessenen Fehler', () => {
  const history = appendTrace(appendTrace(appendTrace(empty, [first], 1), undefined, 2), [second], 3)
  const { stats } = traceView(history, all)
  expect(stats[0]).toEqual({ operation: 'measure', count: 3, errors: 1, measured: 2, missing: 1, mean: 4 })
  expect(stats[1]).toMatchObject({ measured: 0, missing: 3, mean: undefined })
  expect(traceView(history, { ...all, result: 'unavailable' }).stats[0]).toMatchObject({ count: 1, mean: 8, errors: 1 })
})
