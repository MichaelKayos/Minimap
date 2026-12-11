import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { DeliveryEngine } from '@src/main/agent-inbox/delivery-engine'
import { createInboxDelivery } from '@src/main/agent-inbox/delivery-service'
import { DeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import type { DeliveryRuntime } from '@src/main/agent-inbox/delivery-turn'
import type { TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { fixtureRuntime, message, noReply, snapshot } from './delivery-fixture'

function pause() {
  let resume = () => {}
  const waiting = new Promise<void>((resolve) => {
    resume = resolve
  })
  return { waiting, release: () => resume() }
}

function engineOf(runtime: DeliveryRuntime) {
  const journal = new DeliveryJournal(
    { lines: [], append: async () => ({ ok: true }), close: async () => {} },
    () => {}
  )
  const engine = new DeliveryEngine(absolutePath(join(tmpdir(), 'minimap-umgebung')), journal, runtime, () => {})
  engine.resume()
  return engine
}

describe('Aktualität von Quelle und Profil während eines Inbox-Turns', () => {
  it('wartet beim Beenden auf den Abbruch eines Turns und behält die Zustellung als unklar', async () => {
    const canceled = pause()
    const exited = pause()
    const startTurn = vi.fn(async function* (_input: TurnInput, signal: AbortSignal) {
      signal.addEventListener('abort', canceled.release, { once: true })
      await exited.waiting
      yield { kind: 'result', decision: { kind: 'reply', body: 'Verspätet' } } as const
    })
    const writeAnswer = vi.fn(async () => ({ ok: true }) as const)
    const close = vi.fn(async () => {})
    const root = absolutePath(join(tmpdir(), 'minimap-umgebung'))
    const delivery = createInboxDelivery({
      ...fixtureRuntime({ startTurn }),
      writeAnswer,
      openJournal: async () => ({ lines: [], append: async () => ({ ok: true }), close }),
      watchInbox: () => ({ dispose() {}, read: async () => snapshot([message(1)]) }),
      log: { error: vi.fn() }
    })
    delivery.subscribe(root, () => {})
    await vi.waitFor(() => expect(startTurn).toHaveBeenCalledOnce())
    const finished = vi.fn()
    const closing = Promise.resolve(delivery.shutdown()).then(finished)
    try {
      await canceled.waiting
      await vi.waitFor(async () =>
        expect((await delivery.read(root)).deliveries[0]).toMatchObject({
          status: 'uncertain',
          reason: 'interrupted'
        })
      )
      expect(close).not.toHaveBeenCalled()
      expect(finished).not.toHaveBeenCalled()
    } finally {
      exited.release()
      await closing
    }
    expect(close).toHaveBeenCalledOnce()
    expect(writeAnswer).not.toHaveBeenCalled()
    expect((await delivery.read(root)).deliveries[0]?.status).toBe('uncertain')
  })

  it('startet mit unverändertem Profil nach einer anderen Nachricht während des Vorlagenlesens', async () => {
    const template = pause()
    const templateOf = vi.fn(async () => {
      await template.waiting
      return 'Gemeinsame Vorlage'
    })
    const startTurn = vi.fn(async function* () {
      yield noReply
    })
    const engine = engineOf({ ...fixtureRuntime({ startTurn }), templateOf })
    const initial = snapshot([message(1)])
    const profile = initial.profiles[0]
    if (!profile) throw new Error('Das Agentenprofil fehlt.')
    profile.template = 'analyse'
    const next = structuredClone(initial)
    next.revision++
    next.threads[0]?.messages.push(message(2, { expectsResponse: false }))
    const observed = engine.observe(initial)
    await vi.waitFor(() => expect(templateOf).toHaveBeenCalledOnce())
    const updated = engine.observe(next)
    template.release()
    await Promise.all([observed, updated])
    await vi.waitFor(() => expect(engine.snapshot().deliveries[0]?.status).toBe('completed'))
    expect(startTurn).toHaveBeenCalledOnce()
  })

  it('behält wartende Zustellungen bei unklarem Checkout während der Anmeldeprüfung', async () => {
    const auth = pause()
    const startTurn = vi.fn(async function* () {
      yield noReply
    })
    const runtime = fixtureRuntime({ startTurn })
    runtime.provider.authStatus.mockImplementationOnce(async () => {
      await auth.waiting
      return 'signed-in'
    })
    const engine = engineOf(runtime)
    const source = snapshot([message(1), message(2, { to: ['agent:tester'] })])
    const observed = engine.observe(source)
    await vi.waitFor(() => expect(runtime.provider.authStatus).toHaveBeenCalledOnce())
    const updated = engine.observe({ ...source, checkout: undefined })
    auth.release()
    await Promise.all([observed, updated])
    expect(engine.snapshot().deliveries.map(({ status }) => status)).toEqual(['queued', 'queued'])
    expect(startTurn).not.toHaveBeenCalled()
  })

  it.each(['unbekannter Checkout', 'geänderte Nachricht auf der Platte'])(
    'veröffentlicht keine fertige Antwort bei %s',
    async (problem) => {
      const turn = pause()
      const startTurn = vi.fn(async function* () {
        await turn.waiting
        yield { kind: 'result', decision: { kind: 'reply', body: 'Antwort' } } as const
      })
      const writeAnswer = vi.fn(async () => ({ ok: true }) as const)
      let matches = true
      const engine = engineOf({ ...fixtureRuntime({ startTurn }), writeAnswer, sourceMatches: async () => matches })
      const source = snapshot([message(1)])
      await engine.observe(source)
      await vi.waitFor(() => expect(startTurn).toHaveBeenCalledOnce())
      if (problem === 'unbekannter Checkout') await engine.observe({ ...source, checkout: undefined })
      else matches = false
      turn.release()
      await vi.waitFor(() => expect(engine.snapshot().deliveries[0]?.status).toBe('uncertain'))
      expect(writeAnswer).not.toHaveBeenCalled()
    }
  )
})
