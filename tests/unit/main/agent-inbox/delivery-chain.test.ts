import { expect, it, vi } from 'vitest'
import { DeliveryEngine } from '@src/main/agent-inbox/delivery-engine'
import { DeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import { absolutePath } from '@src/shared/brands'
import { defaultDeliverySettings } from '@src/shared/agent-inbox/delivery'
import { fixtureRuntime, message, snapshot, uid } from './delivery-fixture'

const root = absolutePath(process.cwd())
function fixture(runtime = fixtureRuntime()) {
  const lines: string[] = []
  const append = async (line: string) => {
    lines.push(line)
    return { ok: true } as const
  }
  return async () => {
    const journal = new DeliveryJournal({ lines, append, close: async () => {} }, () => {})
    expect(journal.recover()).toBe(true)
    const engine = new DeliveryEngine(root, journal, runtime, () => {})
    await engine.initialize()
    engine.resume()
    return { engine, journal }
  }
}
const initial = message(1)
const correlationId = initial.id
const forwarded = message(2, {
  threadId: uid(300),
  correlationId,
  from: 'agent:architekt',
  to: ['agent:tester'],
  kind: 'handoff'
})
const done = (engine: DeliveryEngine, index = 0) =>
  vi.waitFor(() => expect(engine.snapshot().deliveries[index]?.status).toBe('completed'))

it('pausiert die ganze Kette über Threadgrenzen, erweitert genau eine Grenze und beendet dauerhaft', async () => {
  const reopen = fixture()
  const { engine } = await reopen()
  await engine.configure({ ...defaultDeliverySettings, activations: 1 })
  await engine.observe(snapshot([initial]))
  await done(engine)
  expect(await engine.manage({ action: 'pause', correlationId })).toEqual({ ok: true })
  await engine.close()
  const { engine: next } = await reopen()
  await next.observe(snapshot([initial, forwarded]))
  expect(next.snapshot().deliveries[1]?.attempt).toBe(0)
  await next.manage({ action: 'resume', correlationId })
  expect(next.snapshot().deliveries[1]?.reason).toBe('activation-limit')
  const extend = { action: 'extend', correlationId, limit: 'activations', expected: 1 } as const
  expect(await next.manage(extend)).toEqual({ ok: true })
  await done(next, 1)
  expect(await next.manage(extend)).toEqual({ reason: 'invalid-transition' })
  expect(next.snapshot().settings.activations).toBe(1)
  expect(next.snapshot().chains?.[0]).toMatchObject({ activations: 2, limits: { activations: 2, delegations: 4 } })
  expect(await next.manage({ action: 'end', correlationId })).toEqual({ ok: true })
  await next.close()
  const { engine: last } = await reopen()
  expect(await last.manage({ action: 'resume', correlationId })).toEqual({ reason: 'invalid-transition' })
  expect(last.snapshot().chains?.[0]?.ended).toBe(true)
})

it('erkennt dieselbe Übergabe trotz anderer Nachricht und anderem Thread nach Neustart', async () => {
  const reopen = fixture()
  const { engine } = await reopen()
  await engine.observe(snapshot([initial]))
  await done(engine)
  await engine.observe(snapshot([initial, forwarded]))
  await done(engine, 1)
  await engine.close()
  const { engine: next } = await reopen()
  await next.observe(
    snapshot([initial, forwarded, { ...forwarded, id: uid(4), threadId: uid(301), body: '  BITTE nachsehen. ' }])
  )
  expect(next.snapshot().deliveries[2]).toMatchObject({ attempt: 0, reason: 'repeated-task' })
})

it('pausiert einen Agenten, prüft das Stundenlimit und hält alle neuen Starts beim Notstopp an', async () => {
  const { engine } = await fixture()()
  await engine.configure({ ...defaultDeliverySettings, hourly: 1 })
  await engine.manage({ action: 'agent', recipient: 'architekt', paused: true })
  await engine.observe(snapshot([initial, message(3, { threadId: uid(302), to: ['agent:tester'] })]))
  await done(engine, 1)
  expect(engine.snapshot().deliveries[0]?.attempt).toBe(0)
  await engine.manage({ action: 'agent', recipient: 'architekt', paused: false })
  expect(engine.snapshot().deliveries[0]?.reason).toBe('hour-limit')
  await engine.manage({ action: 'emergency' })
  expect(engine.snapshot().settings.paused).toBe(true)
})

it('lässt beim Notstopp einen unbestätigten Abbruch unklar und startet die Warteschlange nicht', async () => {
  const reopen = fixture(
    fixtureRuntime({
      async *startTurn(_input, signal) {
        if (!signal.aborted)
          await new Promise<void>((resolve) => signal.addEventListener('abort', () => resolve(), { once: true }))
        yield { kind: 'failure', reason: 'offline' }
      }
    })
  )
  const { engine } = await reopen()
  await engine.observe(snapshot([initial, message(8)]))
  expect(engine.runningCount()).toBe(1)
  expect(await engine.manage({ action: 'emergency' })).toEqual({ ok: true })
  await vi.waitFor(() => expect(engine.snapshot().deliveries[0]?.status).toBe('uncertain'))
  await engine.close()
  const { engine: next } = await reopen()
  expect(next.snapshot().settings.paused).toBe(true)
  expect(next.snapshot().deliveries[1]?.attempt).toBe(0)
})

it('begrenzt Starts eines Agenten über zwei unabhängige Ketten hinweg', async () => {
  const { engine } = await fixture()()
  await engine.configure({ ...defaultDeliverySettings, perAgent: 1 })
  await engine.observe(snapshot([initial, message(11)]))
  await done(engine)
  await engine.refresh()
  expect(engine.snapshot().deliveries[1]).toMatchObject({ attempt: 0, reason: 'agent-limit' })
})

it.each([
  ['activeChains', 'active-limit'],
  ['queue', 'queue-limit']
] as const)('prüft %s vor dem zweiten Start', async (key, reason) => {
  const { engine } = await fixture(
    fixtureRuntime({
      async *startTurn(_input, signal) {
        if (!signal.aborted)
          await new Promise<void>((resolve) => signal.addEventListener('abort', () => resolve(), { once: true }))
        yield { kind: 'failure', reason: 'canceled' }
      }
    })
  )()
  await engine.configure({ ...defaultDeliverySettings, [key]: 1 })
  if (key === 'queue') await engine.manage({ action: 'agent', recipient: 'architekt', paused: true })
  await engine.observe(snapshot([initial, message(9, { threadId: uid(304), to: ['agent:tester'] })]))
  expect(engine.snapshot().deliveries[1]).toMatchObject({ attempt: 0, reason })
  await engine.close()
})

it('beendet eine Zustellung, deren Prompt der Turn als zu groß ablehnt, als gescheitert mit too-large (P6)', async () => {
  const { engine } = await fixture(
    fixtureRuntime({
      async *startTurn() {
        yield { kind: 'failure', reason: 'too-large' }
      }
    })
  )()
  await engine.observe(snapshot([initial]))
  await vi.waitFor(() =>
    expect(engine.snapshot().deliveries[0]).toMatchObject({ status: 'failed', reason: 'too-large' })
  )
  await engine.close()
})

it('hält eine Zustellung an einem Grund des Startdiensts an und nennt ihn (cli-aufrufe/08)', async () => {
  const { engine } = await fixture(
    fixtureRuntime({
      async *startTurn() {
        yield { kind: 'failure', reason: 'flag-unknown' }
      }
    })
  )()
  await engine.observe(snapshot([initial]))
  await vi.waitFor(() =>
    expect(engine.snapshot().deliveries[0]).toMatchObject({ status: 'failed', reason: 'flag-unknown' })
  )
  await engine.close()
})
