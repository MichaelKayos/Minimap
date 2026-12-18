import { appendFile, mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { inboxJournal } from '@src/main/adapters/app-data/inbox-journal'
import { DeliveryEngine } from '@src/main/agent-inbox/delivery-engine'
import { createInboxDelivery } from '@src/main/agent-inbox/delivery-service'
import type { DeliveryRuntime } from '@src/main/agent-inbox/delivery-turn'
import { inspectSessionIds, loadDeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import { sid } from '@tests/fakes/session-id'
import { type TurnEvent, type TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { defaultDeliverySettings } from '@src/shared/agent-inbox/delivery'
import type { InboxMessage } from '@src/shared/agent-inbox/model'
import { inboxAttention } from '@src/shared/agent-inbox/questions'
import { deliveryProgress, fixtureRuntime, message, names, noReply, snapshot, uid } from './delivery-fixture'

const root = absolutePath(join(tmpdir(), 'minimap-umgebung'))

describe('Zusteller mit dauerhaftem Journal und Ersatz-Runtime', () => {
  let dir: string
  const engines: DeliveryEngine[] = []

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'minimap-zusteller-'))
  })

  afterEach(async () => {
    await Promise.all(engines.splice(0).map((engine) => engine.close()))
    await rm(dir, { recursive: true, force: true })
  })

  const load = () =>
    loadDeliveryJournal(
      inboxJournal((...names) => absolutePath(join(dir, ...names))),
      root
    )

  async function build(runtime: DeliveryRuntime) {
    const journal = await load()
    if ('reason' in journal) throw new Error(journal.reason)
    const { publish, completed } = deliveryProgress()
    const engine = new DeliveryEngine(root, journal, runtime, publish)
    engines.push(engine)
    await engine.initialize()
    engine.resume()
    return { engine, journal, completed }
  }

  async function journalPath() {
    const journalDir = join(dir, 'agent-inbox')
    const [file] = await readdir(journalDir)
    if (!file) throw new Error('Journal fehlt')
    return join(journalDir, file)
  }

  it('reserviert eine neue Session vor einem einmaligen Neuaufbau nach fehlendem Verlauf', async () => {
    const calls: TurnInput[] = []
    const runtime = fixtureRuntime({
      async *startTurn(input) {
        calls.push(input)
        const opened = await load()
        if ('reason' in opened) throw new Error(opened.reason)
        expect(opened.deliveries.get(input.deliveryId)).toMatchObject({
          sessionId: input.session.id,
          runId: input.runId
        })
        await opened.close()
        if (input.session.kind === 'resume') yield { kind: 'failure', reason: 'session-not-found' }
        else yield noReply
      }
    })
    const { engine } = await build(runtime)
    await engine.observe(snapshot([message(1)]))
    await vi.waitFor(() => expect(engine.snapshot().deliveries[0]?.status).toBe('completed'))
    await engine.observe(snapshot([message(1), message(2)]))
    await vi.waitFor(() => expect(engine.snapshot().deliveries[1]?.status).toBe('completed'))
    expect(calls.map(({ session }) => session.kind)).toEqual(['new', 'resume', 'new'])
    expect(calls[0]?.session.id).toBe(calls[1]?.session.id)
    expect(calls[2]?.session.id).not.toBe(calls[1]?.session.id)
    expect(calls[2]?.deliveryId).toBe(calls[1]?.deliveryId)
    expect(calls[2]?.deadline).toBe(calls[1]?.deadline)
  })

  it('ordnet auch die ersetzte Session einer Zustellung der Inbox zu', async () => {
    const { engine, journal } = await build(fixtureRuntime())
    await engine.observe(snapshot([message(1)]))
    await vi.waitFor(() => expect(engine.snapshot().deliveries[0]?.status).toBe('completed'))
    const [row] = journal.deliveries.values()
    if (!row?.sessionId) throw new Error('Inbox-Session fehlt')
    const replacement = sid(uid(499))
    expect(await journal.append({ deliveries: [{ ...row, sessionId: replacement }] })).toBe(true)
    expect(journal.sessionIds).toEqual(new Set([row.sessionId, replacement]))

    const reopen = await load()
    if ('reason' in reopen) throw new Error(reopen.reason)
    try {
      expect([...reopen.deliveries.values()].map(({ sessionId }) => sessionId)).toEqual([replacement])
      expect(reopen.sessionIds).toEqual(new Set([row.sessionId, replacement]))
    } finally {
      await reopen.close()
    }

    const readOnly = inboxJournal((...names) => absolutePath(join(dir, ...names))).inspect?.()
    if (!readOnly) throw new Error('Journal-Leseweg fehlt')
    const inventory = new Set<string>()
    await inspectSessionIds(readOnly, (id) => inventory.add(id))
    expect(inventory).toEqual(new Set([row.sessionId, replacement]))
    await engine.close()
    engines.splice(engines.indexOf(engine), 1)
    const other = absolutePath(join(tmpdir(), 'minimap-andere-umgebung'))
    const delivery = createInboxDelivery({
      ...fixtureRuntime(),
      openJournal: inboxJournal((...names) => absolutePath(join(dir, ...names))),
      watchInbox: () => ({ read: async () => snapshot([]), dispose: vi.fn() }),
      log: { error: vi.fn() }
    })
    expect(await delivery.knownSessionIds()).toEqual(inventory)
    const active = delivery.subscribe(root, vi.fn())
    const foreign = delivery.subscribe(other, vi.fn())
    try {
      expect(await delivery.ownsSession(root, row.sessionId)).toBe(true)
      expect(await delivery.ownsSession(other, row.sessionId)).toBe(false)
    } finally {
      active.dispose()
      foreign.dispose()
      await delivery.shutdown()
    }
  })

  it('reserviert getrennte IDs für die Freigabefrage und eine spätere Antwort', async () => {
    let calls = 0
    const runtime = {
      ...fixtureRuntime({
        async *startTurn() {
          calls++
          if (calls === 1) yield { kind: 'failure', reason: 'permission-required' }
          else yield { kind: 'result', decision: { kind: 'reply', body: 'Darf jetzt antworten.' } }
        }
      }),
      writeAnswer: vi.fn<NonNullable<DeliveryRuntime['writeAnswer']>>(async () => ({ ok: true }))
    }
    const { engine } = await build(runtime)
    await engine.observe(snapshot([message(1)]))
    await vi.waitFor(() => expect(engine.snapshot().deliveries[0]?.status).toBe('awaiting_approval'))
    const waiting = engine.snapshot().deliveries[0]
    expect(waiting?.reason).toBe('permission-required')
    await engine.control({ id: waiting?.id ?? '', action: 'run' })
    await vi.waitFor(() => expect(engine.snapshot().deliveries[0]?.status).toBe('completed'))
    const answers = runtime.writeAnswer.mock.calls.map(([, answer]) => answer)
    expect(answers.map(({ decision }) => decision.kind)).toEqual(['request_human', 'reply'])
    expect(answers[0]?.id).not.toBe(answers[1]?.id)
  })

  it('meldet eine fehlende Freigabe ohne Schreibrecht zum Menschen und startet sie nicht manuell', async () => {
    const runtime = {
      ...fixtureRuntime({
        async *startTurn() {
          yield { kind: 'failure', reason: 'permission-required' }
        }
      }),
      writeAnswer: vi.fn<NonNullable<DeliveryRuntime['writeAnswer']>>(async () => ({ ok: true }))
    }
    const { engine } = await build(runtime)
    const input = snapshot([message(1)])
    const agent = input.profiles.find(({ id }) => id === 'architekt')
    if (agent) agent.allowedTargets = ['agent:tester']
    await engine.observe(input)
    await vi.waitFor(() => expect(engine.snapshot().deliveries[0]?.status).toBe('awaiting_approval'))
    const [row] = engine.snapshot().deliveries
    expect(row?.reason).toBe('permission-contact-unavailable')
    expect(runtime.writeAnswer).not.toHaveBeenCalled()
    expect(inboxAttention(input, engine.snapshot())).toMatchObject([{ kind: 'permission-required', messageId: uid(1) }])
    expect(await engine.control({ id: row?.id ?? '', action: 'run' })).toEqual({ reason: 'invalid-transition' })
  })

  it.each([true, false])(
    'stellt eine ausdrückliche Runde nacheinander zu und startet Antworten nicht (%s)',
    async (mode) => {
      const calls: string[] = []
      let release = (): void => undefined
      const gate = new Promise<void>((resolve) => {
        release = resolve
      })
      const runtime = fixtureRuntime({
        async *startTurn(input) {
          calls.push(input.agentId)
          if (input.agentId === 'architekt') await gate
          yield noReply
        }
      })
      const { engine, completed } = await build(runtime)
      const first = message(1, { to: ['agent:architekt', 'agent:tester', 'agent:pruefer'], round: !mode })
      const answer = message(2, {
        from: 'agent:architekt',
        to: ['agent:tester'],
        kind: 'response',
        correlationId: first.id,
        replyTo: first.id
      })
      const round = snapshot([first, answer], { round: mode })
      try {
        await Promise.all([engine.observe(round), engine.observe(round), engine.observe(round)])
        expect(calls).toEqual(['architekt'])
      } finally {
        release()
      }
      await Promise.all(names.map((_, index) => completed(index)))
      expect(engine.snapshot().deliveries.filter((row) => row.status === 'completed')).toHaveLength(3)
      expect(calls).toEqual(names)
      await engine.observe(round)
      expect(calls).toHaveLength(3)
    }
  )

  it.each(['Inbox', 'Unterhaltung'])(
    'behält nach Neustart die Pause der %s und aktiviert keine Historie',
    async (scope) => {
      const runtime = fixtureRuntime()
      const first = await build(runtime)
      const id = message(1).threadId
      if (scope === 'Inbox') await first.engine.configure({ ...defaultDeliverySettings, paused: true })
      else {
        await first.engine.observe(snapshot([message(3, { isNew: false })]))
        expect(await first.engine.pauseThread(id, true)).toEqual({ ok: true })
      }
      await first.engine.observe(snapshot([message(1)]))
      const [waiting] = first.engine.snapshot().deliveries
      expect(waiting?.status).toBe('queued')
      await first.engine.close()
      engines.pop()
      const second = await build(runtime)
      await second.engine.observe(snapshot([message(1, { isNew: false }), message(2, { isNew: false })]))
      expect(second.engine.snapshot().deliveries[0]).toMatchObject({ status: 'queued', attempt: 0 })
      if (scope === 'Inbox') await second.engine.configure(defaultDeliverySettings)
      else expect(await second.engine.pauseThread(id, false)).toEqual({ ok: true })
      await vi.waitFor(() => expect(second.engine.snapshot().deliveries[0]?.status).toBe('completed'))
      expect(second.engine.snapshot().deliveries.map((row) => row.id)).toEqual([waiting?.id])
    }
  )

  it('startet eine wartende Zustellung nach einem ungeöffneten Branchwechsel nicht', async () => {
    const runtime = fixtureRuntime()
    const { engine } = await build(runtime)
    await engine.configure({ ...defaultDeliverySettings, paused: true })
    await engine.observe(snapshot([message(1)]))
    await engine.observe(snapshot([message(1, { isNew: false })], { checkout: 'andere-branche' }))
    await engine.configure(defaultDeliverySettings)
    expect(engine.snapshot().deliveries[0]).toMatchObject({ status: 'canceled', reason: 'source-changed', attempt: 0 })
    expect(runtime.provider.authStatus).not.toHaveBeenCalled()
  })

  it('verlangt für manuelle Agenten genau eine ausdrückliche Freigabe und erhält die Zustell-ID', async () => {
    const { engine } = await build(fixtureRuntime())
    await engine.observe(snapshot([message(1)], { manual: 'architekt' }))
    const [waiting] = engine.snapshot().deliveries
    expect(waiting?.status).toBe('awaiting_approval')
    expect(await engine.control({ id: waiting?.id ?? '', action: 'run' })).toEqual({ ok: true })
    await vi.waitFor(() =>
      expect(engine.snapshot().deliveries[0]).toMatchObject({
        status: 'completed',
        id: waiting?.id,
        attempt: 1
      })
    )
    expect(await engine.control({ id: waiting?.id ?? '', action: 'run' })).toEqual({ reason: 'invalid-transition' })
  })

  it('lässt einen Agenten die Grenze weder mit einem neuen Chat noch mit einer neuen Kausalitäts-ID umgehen', async () => {
    const { engine, completed } = await build(fixtureRuntime())
    await engine.configure({ ...defaultDeliverySettings, activations: 1 })
    await engine.observe(snapshot([message(1)]))
    await completed(0)
    const relay = { from: 'agent:architekt', to: ['agent:tester'], threadId: uid(901) }
    const continued = message(2, { ...relay, correlationId: uid(1) })
    const fabricated = message(3, relay)
    await engine.observe(snapshot([message(1), continued, fabricated]))
    expect(engine.snapshot().deliveries.map(({ status, reason }) => [status, reason])).toEqual([
      ['completed', undefined],
      ['blocked', 'activation-limit'],
      ['canceled', 'unauthorized']
    ])
    const otherChat = message(4)
    await engine.observe(snapshot([message(1), continued, fabricated, otherChat]))
    await completed(3)
    expect(engine.snapshot().deliveries.at(-1)?.status).toBe('completed')
    expect(engine.snapshot().deliveries[1]?.status).toBe('blocked')
    const reply = message(5, {
      threadId: uid(901),
      kind: 'response',
      replyTo: continued.id,
      correlationId: continued.correlationId,
      expectsResponse: false
    })
    await engine.observe(snapshot([message(1), continued, fabricated, otherChat, reply]))
    expect(engine.snapshot().deliveries[1]?.status).toBe('blocked')
    const fresh = snapshot([message(1), continued, fabricated, otherChat, reply, message(6, { threadId: uid(901) })])
    await engine.observe(fresh)
    await completed(4)
    expect(engine.snapshot().deliveries.at(-1)?.status).toBe('completed')
    expect(engine.snapshot().deliveries[1]?.status).toBe('canceled')
  })

  it('bricht unbekannte Absender und unzulässige Empfänger im neuen Chat ab', async () => {
    const { engine } = await build(fixtureRuntime())
    const seed = message(1)
    await engine.observe(snapshot([seed]))
    await vi.waitFor(() => expect(engine.snapshot().deliveries[0]?.status).toBe('completed'))
    const relay = { from: 'agent:architekt', to: ['agent:tester'], threadId: uid(901), correlationId: seed.id }
    const blocked = snapshot([seed, message(2, relay), message(3, { ...relay, from: 'agent:unbekannt' })])
    blocked.threads.find(({ id }) => id === uid(901))?.participants.push('agent:unbekannt')
    const author = blocked.profiles.find(({ id }) => id === 'architekt')
    if (author) author.allowedTargets = ['human:owner']
    await engine.observe(blocked)
    expect(engine.snapshot().deliveries.slice(1)).toMatchObject([
      { status: 'canceled', reason: 'unauthorized', attempt: 0 },
      { status: 'canceled', reason: 'unauthorized', attempt: 0 }
    ])
  })

  it('schreibt kein Delegate-Ergebnis für ein unbekanntes Ziel', async () => {
    const writeAnswer = vi.fn<NonNullable<DeliveryRuntime['writeAnswer']>>(async () => ({ ok: true }))
    const { engine } = await build({
      ...fixtureRuntime({
        async *startTurn() {
          yield {
            kind: 'result',
            decision: { kind: 'delegate', target: 'agent:unbekannt', body: 'Bitte weitergeben.' }
          }
        }
      }),
      writeAnswer
    })
    const input = snapshot([message(1)])
    const author = input.profiles.find(({ id }) => id === 'architekt')
    author?.allowedTargets.push('agent:unbekannt')
    await engine.observe(input)
    await vi.waitFor(() =>
      expect(engine.snapshot().deliveries[0]).toMatchObject({ status: 'failed', reason: 'unauthorized' })
    )
    expect(writeAnswer).not.toHaveBeenCalled()
  })

  it('behandelt nur den ausgewählten Stopp als bestätigt und schreibt beim Schließen unklar', async () => {
    const calls: Array<{ input: TurnInput; signal: AbortSignal }> = []
    const { engine } = await build(
      fixtureRuntime({
        async *startTurn(input, signal) {
          calls.push({ input, signal })
          await new Promise<void>((end) => signal.addEventListener('abort', () => end(), { once: true }))
          yield { kind: 'failure', reason: input.agentId === 'architekt' ? 'canceled' : 'unclear' }
        }
      })
    )
    const input = snapshot([
      message(1, { to: ['agent:architekt', 'agent:tester'] }),
      message(2, { threadId: uid(901) }),
      message(3, { threadId: uid(902), to: ['agent:tester'] })
    ])
    const profile = input.profiles.find(({ id }) => id === 'architekt')
    if (profile) profile.maxConcurrentRuns = 5
    await engine.observe(input)
    await vi.waitFor(() => expect(calls).toHaveLength(2))
    const [first, second] = calls
    expect(calls.map(({ input }) => [input.agentId, input.threadId])).toEqual([
      ['architekt', uid(900)],
      ['tester', uid(902)]
    ])
    expect(await engine.control({ id: first?.input.deliveryId ?? '', action: 'stop' })).toEqual({ ok: true })
    await vi.waitFor(() => expect(engine.snapshot().deliveries[0]?.status).toBe('canceled'))
    expect(second?.signal.aborted).toBe(false)
    await engine.suspend()
    expect(engine.snapshot().deliveries.find(({ id }) => id === second?.input.deliveryId)?.status).toBe('uncertain')
  })

  it('macht einen dauerhaft reservierten Turn nach hartem Abbruch unklar und startet ihn nicht von selbst', async () => {
    let finish: (() => void) | undefined
    const runtime = fixtureRuntime({
      async *startTurn() {
        await new Promise<void>((end) => {
          finish = end
        })
        yield { kind: 'failure', reason: 'unclear' }
      }
    })
    const first = await build(runtime)
    await first.engine.observe(snapshot([message(1)]))
    const [running] = first.engine.snapshot().deliveries
    expect(running?.status).toBe('running')
    // Nur den Deskriptor freigeben. Der Zusteller hatte keine Gelegenheit, etwas über das Ende einzutragen.
    await first.journal.close()
    const freshRuntime = fixtureRuntime()
    const second = await build(freshRuntime)
    await second.engine.observe(snapshot([message(1, { isNew: false })]))
    expect(second.engine.snapshot().deliveries[0]).toMatchObject({
      id: running?.id,
      attempt: 1,
      status: 'uncertain',
      reason: 'interrupted'
    })
    expect(freshRuntime.provider.authStatus).not.toHaveBeenCalled()
    await first.engine.suspend()
    finish?.()
    expect(await second.engine.control({ id: running?.id ?? '', action: 'retry' })).toEqual({ ok: true })
    await vi.waitFor(() =>
      expect(second.engine.snapshot().deliveries[0]).toMatchObject({
        id: running?.id,
        attempt: 2,
        status: 'completed'
      })
    )
  })

  it('erkennt eine fertige Antwort nach einem Absturz zwischen Veröffentlichung und Journalabschluss', async () => {
    const emitted: InboxMessage[] = []
    const runtime = {
      ...fixtureRuntime({
        async *startTurn(): AsyncIterable<TurnEvent> {
          yield { kind: 'result', decision: { kind: 'reply', body: 'Antwort' } }
        }
      }),
      writeAnswer: vi.fn<NonNullable<DeliveryRuntime['writeAnswer']>>(async (_root, answer) => {
        emitted.push(
          message(3, {
            id: answer.id,
            from: 'agent:architekt',
            to: ['human:owner'],
            replyTo: answer.message.id,
            correlationId: answer.message.correlationId,
            kind: 'response'
          })
        )
        return { reason: 'failed' }
      })
    }
    const first = await build(runtime)
    await first.engine.observe(snapshot([message(1)]))
    await vi.waitFor(() => expect(first.engine.snapshot().deliveries[0]?.status).toBe('uncertain'))
    await first.engine.close()
    engines.pop()
    const second = await build(runtime)
    await second.engine.observe(snapshot([message(1, { isNew: false }), ...emitted]))
    expect(second.engine.snapshot().deliveries[0]?.status).toBe('completed')
    expect(runtime.writeAnswer).toHaveBeenCalledTimes(1)
  })

  it('repariert eine halbe letzte Journalzeile und sperrt ein Journal mit einer kaputten vollen Zeile', async () => {
    const { engine } = await build(fixtureRuntime())
    await engine.configure({ ...defaultDeliverySettings, paused: true })
    await engine.close()
    engines.pop()
    const file = await journalPath()
    const valid = await readFile(file, 'utf8')
    await appendFile(file, '{"version":1,"deli')
    const repaired = await build(fixtureRuntime())
    expect(repaired.engine.snapshot().settings.paused).toBe(true)
    expect(await readFile(file, 'utf8')).toBe(valid)
    await repaired.engine.close()
    engines.pop()
    await appendFile(file, '{fehler}\n')
    expect(await load()).toEqual({ reason: 'damaged' })
  })

  it('verschickt nach ersetztem Journal keine neue Nachricht', async () => {
    const { engine } = await build(fixtureRuntime())
    const file = await journalPath()
    const runtime = fixtureRuntime()
    await engine.close()
    engines.pop()
    const again = await build(runtime)
    await appendFile(file, 'unerwartet')
    await again.engine.observe(snapshot([message(1)]))
    expect(again.engine.snapshot().journalAvailable).toBe(false)
    expect(runtime.provider.authStatus).not.toHaveBeenCalled()
  })
})
