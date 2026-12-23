import { expect, it, vi } from 'vitest'
import { processLog } from '@src/main/diagnostics'
import { createTraceStore } from '@src/main/diagnostics/trace-store'

it('trennt parallele Anfragen und nutzt die Kennung des Protokolls ohne eigene Logzeile', async () => {
  const output = vi.spyOn(console, 'log').mockImplementation(() => {})
  try {
    const { requests, traces, log } = processLog(undefined, undefined, {})
    const access = traces.open('system-monitor')
    await Promise.all(
      ['deadbeef', '00000000'].map((id) =>
        requests.run(id, async () => {
          await Promise.resolve()
          log.info('test', { path: '/secret' })
          await access.run('measure', async () => '/secret')
        })
      )
    )
    const { samples } = traces.read()
    expect(samples.map((s) => s.requestId)).toEqual(['deadbeef', '00000000'])
    expect(samples[0]?.traceId).not.toEqual(samples[1]?.traceId)
    expect(output).toHaveBeenCalledTimes(3)
    expect(output).toHaveBeenCalledWith(expect.stringContaining('deadbeef'))
    expect(JSON.stringify(samples)).not.toContain('secret')
  } finally {
    output.mockRestore()
  }
})

it('lässt nur die zugeteilten Operationen und Ausgänge durch', () => {
  const store = createTraceStore()
  const access = store.open('system-monitor')
  for (const operation of ['start', '/secret', { operation: 'measure', source: 'app', prompt: '/secret' }]) {
    expect(Reflect.apply(access.run, undefined, [operation, () => 42])).toBe(42)
  }
  const unknown = Reflect.apply(store.open, undefined, ['constructor'])
  expect(unknown.run('start', () => 42)).toBe(42)
  const trace = access.start('measure')
  Reflect.apply(trace.finish, undefined, [{ outcome: 'ok', traceId: 'secret', message: '/secret' }])
  expect(store.read()).toMatchObject({ samples: [], missing: 5 })
})

it('beendet Fehler genau einmal und reicht die ursprüngliche Ausnahme weiter', async () => {
  const store = createTraceStore()
  const access = store.open('system-monitor')
  const error = new Error('/secret')
  expect(() =>
    access.run('measure', () => {
      throw error
    })
  ).toThrow(error)
  await expect(
    access.run('measure', async (trace) =>
      trace.child('systemList', async () => {
        throw error
      })
    )
  ).rejects.toBe(error)
  expect(store.read().samples.map((s) => [s.spanId, s.parentSpanId, s.outcome])).toEqual([
    [1, undefined, 'failed'],
    [2, 1, 'failed'],
    [1, undefined, 'failed']
  ])
  expect(JSON.stringify(store.read())).not.toContain('secret')
})

it.each(['signal', 'dispose'])(
  'schließt offene Schritte bei Abbruch über %s und ignoriert späte Antworten',
  async (mode) => {
    const store = createTraceStore()
    const access = store.open('system-monitor')
    const controller = new AbortController()
    let release!: (value: number) => void
    const pending = new Promise<number>((resolve) => {
      release = resolve
    })
    const value = access.run('measure', (trace) => trace.child('systemList', () => pending), controller.signal)
    if (mode === 'signal') controller.abort()
    access.dispose()
    const before = store.read()
    expect(before.samples.map((s) => s.outcome)).toEqual(['aborted', 'aborted'])
    release(42)
    expect(await value).toBe(42)
    expect(store.read()).toEqual(before)
    expect(access.run('measure', () => 5)).toBe(5)
    expect(store.read().samples).toHaveLength(2)
  }
)

it('begrenzt Quellen und verwirft die ältesten Proben', () => {
  let time = 0
  const store = createTraceStore(undefined, () => time)
  const sources = Array.from({ length: 17 }, () => store.open('app'))
  for (const access of sources) access.run('start', () => ++time)
  expect(store.read()).toMatchObject({ active: 16, missing: 1 })
  sources[0]?.dispose()
  const access = store.open('system-monitor')
  for (let i = 0; i < 256; i++) access.run('measure', () => ++time)
  const result = store.read()
  expect(result).toMatchObject({ active: 16, dropped: 16 })
  expect(result.samples).toHaveLength(256)
  expect(result.samples[0]).toMatchObject({ started: 17, ended: 18, durationMs: 1 })
})

it('begrenzt auch offene Abläufe und Schritte und gibt ihre Plätze wieder frei', () => {
  const store = createTraceStore()
  const access = store.open('system-monitor')
  const traces = Array.from({ length: 33 }, () => access.start('measure'))
  for (let i = 0; i < 32; i++) expect(traces[0]?.child('systemList', () => i)).toBe(i)
  for (const trace of traces) trace.finish('ok')
  expect(store.read()).toMatchObject({ missing: 2 })
  expect(store.read().samples).toHaveLength(63)
  const signal = AbortSignal.abort()
  expect(access.run('measure', () => 7, signal)).toBe(7)
  expect(store.read().samples.at(-1)?.outcome).toBe('aborted')
})

it('zählt den Ausfall der Diagnose ohne den Fachaufruf zu wiederholen', () => {
  const store = createTraceStore(() => {
    throw new Error('/secret')
  })
  const work = vi.fn(() => 5)
  expect(store.open('app').run('start', work)).toBe(5)
  expect(work).toHaveBeenCalledOnce()
  expect(store.read()).toMatchObject({ samples: [], missing: 1 })
})
