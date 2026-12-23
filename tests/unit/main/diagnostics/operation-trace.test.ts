import { expect, it } from 'vitest'
import { createTraceStore } from '@src/main/diagnostics/trace-store'

it('misst überlappende Schritte in Startreihenfolge und übernimmt keine Nutzdaten', async () => {
  let time = 4
  const trace = createTraceStore(
    undefined,
    () => time,
    () => 1712345678901
  )
    .ports.openMonitor()
    .start('measure')
  let release!: (value: string) => void
  const trees = trace.child(
    'processTrees',
    () =>
      new Promise<string>((resolve) => {
        release = resolve
      })
  )
  time = 5
  const list = await trace.child(
    'systemList',
    async () => undefined,
    () => 'unavailable'
  )
  expect(list).toBeUndefined()
  time = 12
  release('/secret')
  expect(await trees).toBe('/secret')
  time = 14
  const { observations = [] } = trace.finish('ok')
  const traceId = observations[0]?.traceId
  expect(traceId).toBeTruthy()
  const common = { traceId, timestamp: 1712345678901, source: 'system-monitor', level: 'info', outcome: 'ok' }
  expect(observations).toEqual([
    { ...common, operation: 'measure', durationMs: 10, spanId: 1 },
    { ...common, operation: 'processTrees', durationMs: 8, spanId: 2, parentSpanId: 1 },
    {
      ...common,
      operation: 'systemList',
      durationMs: 0,
      spanId: 3,
      parentSpanId: 1,
      level: 'warn',
      outcome: 'unavailable'
    }
  ])
  expect(createTraceStore().ports.openMonitor().start('measure').finish('ok').observations?.[0]?.traceId).not.toBe(
    traceId
  )
})

it('verwirft bei Ausfall der Uhr auch nach der Abfrage nur die Diagnose', async () => {
  let calls = 0
  const trace = createTraceStore(undefined, () => {
    if (calls === 1) throw new Error('Uhr')
    return 5
  })
    .ports.openMonitor()
    .start('measure')
  const result = await trace.child('systemList', async () => ++calls)
  expect(result).toBe(1)
  expect(trace.finish('ok')).toEqual({})
  expect(calls).toBe(1)
})

it('lässt die Diagnose bei ungültigem Messzeitpunkt weg', () => {
  const trace = createTraceStore(
    undefined,
    () => 1,
    () => Number.NaN
  )
    .ports.openMonitor()
    .start('measure')
  expect(trace.finish('ok')).toEqual({})
})
