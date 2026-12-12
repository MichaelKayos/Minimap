import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { DeliveryEngine } from '@src/main/agent-inbox/delivery-engine'
import { createInboxDelivery } from '@src/main/agent-inbox/delivery-service'
import { DeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import type { DeliveryRuntime } from '@src/main/agent-inbox/delivery-turn'
import type { TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { defaultDeliverySettings } from '@src/shared/agent-inbox/delivery'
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

describe('Archiv und Zeitgrenze für Inbox-Turns', () => {
  it('begrenzt Folgeturns auf die verbleibende Zeit ihrer Kausalkette', async () => {
    let now = 10_000
    const calls: TurnInput[] = []
    let followupSignal: AbortSignal | undefined
    const runtime = {
      ...fixtureRuntime({
        async *startTurn(input, signal) {
          calls.push(input)
          if (input.agentId === 'architekt') {
            yield noReply
            return
          }
          followupSignal = signal
          await new Promise<void>((done) => signal.addEventListener('abort', () => done(), { once: true }))
          yield { kind: 'failure', reason: 'canceled' }
        }
      }),
      now: () => now
    }
    const engine = engineOf(runtime)
    const first = message(1)
    await engine.observe(snapshot([first]))
    await vi.waitFor(() => expect(engine.snapshot().deliveries[0]?.status).toBe('completed'))
    expect(calls[0]?.deadline).toBe(now + defaultDeliverySettings.turnMinutes * 60_000)

    const chainDeadline = now + defaultDeliverySettings.chainMinutes * 60_000
    now = chainDeadline - 60_000
    const followup = message(2, {
      kind: 'assignment',
      from: 'agent:architekt',
      to: ['agent:tester'],
      correlationId: first.correlationId
    })
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      await engine.observe(snapshot([first, followup]))
      expect(calls[1]?.deadline).toBe(chainDeadline)
      await vi.advanceTimersByTimeAsync(59_999)
      expect(followupSignal?.aborted).toBe(false)
      now = chainDeadline
      await vi.advanceTimersByTimeAsync(1)
      expect(followupSignal?.aborted).toBe(true)
    } finally {
      vi.useRealTimers()
    }
    await vi.waitFor(() =>
      expect(engine.snapshot().deliveries[1]).toMatchObject({ status: 'uncertain', reason: 'chain-timeout' })
    )
  })

  it('veröffentlicht keine Antwort, wenn die Kausalkette während der Schreibprüfung ausläuft', async () => {
    let now = 10_000
    let deadline = 0
    const saved = vi.fn()
    const writeAnswer = vi.fn<NonNullable<DeliveryRuntime['writeAnswer']>>(async (_root, _answer, live) => {
      now = deadline
      if (!(await live())) return { reason: 'failed' }
      saved()
      return { ok: true }
    })
    const engine = engineOf({
      ...fixtureRuntime({
        async *startTurn(input) {
          deadline = input.deadline
          yield { kind: 'result', decision: { kind: 'reply', body: 'Antwort' } }
        }
      }),
      now: () => now,
      writeAnswer
    })
    await engine.configure({ ...defaultDeliverySettings, chainMinutes: 1 })
    await engine.observe(snapshot([message(1)]))
    await vi.waitFor(() =>
      expect(engine.snapshot().deliveries[0]).toMatchObject({ status: 'uncertain', reason: 'chain-timeout' })
    )
    expect(writeAnswer).toHaveBeenCalledOnce()
    expect(saved).not.toHaveBeenCalled()
  })

  it('verwirft vorgemerkte Zustellungen einer archivierten Runde auch während der Pause', async () => {
    const runtime = fixtureRuntime()
    const engine = engineOf(runtime)
    await engine.configure({ ...defaultDeliverySettings, paused: true })
    const open = snapshot([message(1)])
    await engine.observe(open)
    expect(engine.snapshot().deliveries[0]?.status).toBe('queued')

    const archived = engine.observe({
      ...open,
      threads: open.threads.map((thread) => ({ ...thread, lifecycle: 'archived' }))
    })
    const reopened = engine.observe({
      ...open,
      threads: open.threads.map((thread) => ({
        ...thread,
        messages: thread.messages.map((entry) => ({ ...entry, archivedHistory: true }))
      }))
    })
    await Promise.all([archived, reopened])
    expect(engine.snapshot().deliveries[0]).toMatchObject({ status: 'canceled', reason: 'source-changed' })
    await engine.configure(defaultDeliverySettings)
    expect(runtime.provider.authStatus).not.toHaveBeenCalled()
  })
})
