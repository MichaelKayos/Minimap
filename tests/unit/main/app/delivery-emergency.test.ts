/**
 * Der Notstopp der Inbox und die eigenen Turns der Zustellung (AGENT-34): Er bricht sie ab und sperrt neue Starts, bevor
 * er auf irgendetwas wartet, auch wenn die Warteschlange des Ordners gerade steht. Mit dem echten Journal auf der Platte.
 */
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { inboxJournal } from '@src/main/adapters/app-data/inbox-journal'
import { createInboxDelivery, type InboxDelivery } from '@src/main/agent-inbox'
import type { InboxJournal, OpenInboxJournal } from '@src/main/ports/inbox-journal'
import { defaultDeliverySettings } from '@src/shared/agent-inbox/delivery'
import type { InboxMessage, InboxSnapshot } from '@src/shared/agent-inbox/model'
import type { TurnInput } from '@src/shared/agent-provider'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { message, names, snapshot, uid } from '@tests/fakes/inbox-snapshot'

const here = absolutePath(join(tmpdir(), 'notstopp-eins'))
const there = absolutePath(join(tmpdir(), 'notstopp-zwei'))
const canceled = { status: 'canceled', reason: 'canceled', attempt: 1 }
const waiting = { status: 'queued', attempt: 0 }

/** Je Empfänger eine Nachricht in einem eigenen Gespräch, damit sie nebeneinander laufen. */
const messageTo = (at: number) =>
  message(at + 1, { threadId: uid(900 + at), to: ['agent:' + names[at % names.length]!] })

/** Großzügig, denn das Journal schreibt auf eine echte, vielleicht ausgelastete Platte. */
const patience = 10_000

/** Eine Stelle, an der die Warteschlange wartet, bis der Test sie freigibt. */
function gate() {
  let open = (): void => undefined
  let held: Promise<void> | undefined
  return {
    hold: () => void (held ??= new Promise((resolve) => (open = resolve))),
    release() {
      held = undefined
      open()
    },
    pass: async () => held
  }
}

describe('Notstopp und die Turns der Zustellung', { timeout: 30_000 }, () => {
  let dir: string
  let app: ReturnType<typeof start>
  const [login, source, saving] = [gate(), gate(), gate()]
  let full = false
  /** Was gerade vor der Warteschlange wartet, etwa die Anmeldefrage. */
  const asked = vi.fn()

  const openJournal: OpenInboxJournal = async (root) => {
    const journal = await inboxJournal((...parts) => absolutePath(join(dir, ...parts)))(root)
    if ('reason' in journal) return journal
    const append: InboxJournal['append'] = async (...line) => {
      await saving.pass()
      return full ? { reason: 'unavailable' } : journal.append(...line)
    }
    return { lines: journal.lines, append, close: () => journal.close() }
  }

  function start() {
    const turns: { input: TurnInput; signal: AbortSignal; aborts: number; done: boolean; finish(): void }[] = []
    const inboxes = new Map<AbsolutePath, { shown: InboxSnapshot; notify(next: InboxSnapshot): void }>()
    let revision = 1
    const delivery: InboxDelivery = createInboxDelivery({
      openJournal,
      watchInbox(root, notify) {
        inboxes.set(root, { shown: inboxes.get(root)?.shown ?? snapshot([]), notify })
        return { read: async () => inboxes.get(root)!.shown, dispose: () => undefined }
      },
      provider: {
        async authStatus() {
          asked('login')
          await login.pass()
          return 'signed-in'
        },
        turns: {
          async *startTurn(input, signal) {
            const turn = { input, signal, aborts: 0, done: false, finish: (): void => undefined }
            turns.push(turn)
            const finished = await new Promise<boolean>((resolve) => {
              turn.finish = () => resolve(true)
              signal.addEventListener('abort', () => (turn.aborts++, resolve(false)))
              if (signal.aborted) resolve(false)
            })
            turn.done = true
            yield finished
              ? { kind: 'result', decision: { kind: 'no_reply' } }
              : { kind: 'failure', reason: 'canceled' }
          }
        }
      },
      async sourceMatches() {
        asked('source')
        await source.pass()
        return true
      },
      now: Date.now,
      uuid: () => crypto.randomUUID(),
      log: { error: vi.fn() }
    })
    function post(root: AbsolutePath, messages: InboxMessage[]) {
      const inbox = inboxes.get(root)!
      inbox.shown = { ...snapshot(messages), revision: ++revision }
      inbox.notify(inbox.shown)
    }
    return { turns, delivery, post }
  }

  beforeEach(async () => {
    full = false
    asked.mockClear()
    dir = await mkdtemp(join(tmpdir(), 'notstopp-'))
    app = start()
  })
  afterEach(async () => {
    for (const each of [login, source, saving]) each.release()
    await app.delivery.shutdown()
    await rm(dir, { recursive: true, force: true })
  })

  async function restart() {
    await app.delivery.shutdown()
    app = start()
  }
  const rows = async (root: AbsolutePath) => (await app.delivery.read(root)).deliveries
  const running = () => app.turns.filter(({ signal, done }) => !signal.aborted && !done).length
  const started = (count: number) => vi.waitFor(() => expect(app.turns).toHaveLength(count), patience)
  const settled = () => new Promise((resolve) => setTimeout(resolve, 60))
  const resume = (root: AbsolutePath) => app.delivery.configure(root, defaultDeliverySettings)

  const stop = () => app.delivery.manage(here, { action: 'emergency' })
  function open(root: AbsolutePath, messages: InboxMessage[]) {
    app.delivery.subscribe(root, () => undefined)
    app.post(root, messages)
  }

  it('bricht sofort ab, während die Anmeldefrage die Schlange hält, und beginnt den Wartenden erst nach dem Fortsetzen', async () => {
    open(here, [messageTo(0)])
    open(there, [messageTo(0)])
    await started(2)
    expect(app.delivery.runningCount()).toBe(2)
    expect(app.delivery.runningCount(here)).toBe(1)
    expect(app.delivery.runningCount(there)).toBe(1)
    login.hold()
    asked.mockClear()
    app.post(here, [messageTo(0), messageTo(1)])
    await vi.waitFor(() => expect(asked).toHaveBeenCalledWith('login'), patience)
    const result = stop()
    expect(running()).toBe(0)
    login.release()
    expect(await result).toEqual({ ok: true })
    await settled()
    expect(app.turns.map(({ aborts }) => aborts)).toEqual([1, 1])
    await vi.waitFor(async () => expect(await rows(here)).toMatchObject([canceled, waiting]), patience)
    await vi.waitFor(async () => expect(await rows(there)).toMatchObject([canceled]), patience)
    await resume(here)
    await started(3)
    expect(app.delivery.runningCount(here)).toBe(1)
    expect(app.delivery.runningCount(there)).toBe(0)
    expect(app.turns[2]!.input.agentId).toBe(names[1])
    app.turns[2]!.finish()
    await vi.waitFor(async () => expect(await rows(here)).toMatchObject([canceled, { status: 'completed' }]), patience)
    await settled()
    expect(app.turns).toHaveLength(3)
  })

  it('bricht ab, während das Journal langsam speichert; das schon wartende Fortsetzen startet das Übrige', async () => {
    open(here, [messageTo(0)])
    await started(1)
    saving.hold()
    app.post(here, [messageTo(0), messageTo(1)])
    await settled()
    const results = [stop(), stop(), resume(here)]
    expect(running()).toBe(0)
    await settled()
    expect(app.turns).toHaveLength(1)
    saving.release()
    expect(await Promise.all(results)).toEqual([{ ok: true }, { ok: true }, { ok: true }])
    await started(2)
    expect(app.turns.map(({ aborts }) => aborts)).toEqual([1, 0])
    await vi.waitFor(async () => expect(await rows(here)).toMatchObject([canceled, { status: 'running', attempt: 1 }]))
  })

  const endChain = () => app.delivery.manage(here, { action: 'end', correlationId: uid(1) })

  it('nimmt mit dem Ende der Kette auch die Antwort zurück, die kommt, während die Warteschlange steht', async () => {
    open(here, [messageTo(0)])
    await started(1)
    login.hold()
    asked.mockClear()
    app.post(here, [messageTo(0), messageTo(1)])
    await vi.waitFor(() => expect(asked).toHaveBeenCalledWith('login'), patience)
    const result = endChain()
    await settled()
    app.turns[0]!.finish()
    await settled()
    login.release()
    expect(await result).toEqual({ ok: true })
    await vi.waitFor(async () => expect((await rows(here))[0]).toMatchObject(canceled), patience)
    await started(2)
    expect(app.turns.map(({ aborts }) => aborts)).toEqual([1, 0])
  })

  it('nimmt auch die Antwort eines Turns zurück, der erst nach dem Ende seiner Kette begann', async () => {
    source.hold()
    open(here, [messageTo(0)])
    await vi.waitFor(() => expect(asked).toHaveBeenCalledWith('source'), patience)
    const result = endChain()
    await settled()
    saving.hold()
    source.release()
    await started(1)
    app.turns[0]!.finish()
    await settled()
    saving.release()
    expect(await result).toEqual({ ok: true })
    await vi.waitFor(async () => expect(await rows(here)).toMatchObject([canceled]), patience)
  })

  it('stoppt auch einen reservierten Turn, den der Zusteller erst nach dem Klick beginnt', async () => {
    source.hold()
    open(here, [messageTo(0)])
    await vi.waitFor(() => expect(asked).toHaveBeenCalledWith('source'), patience)
    const [row] = await rows(here)
    expect(row).toMatchObject({ status: 'running' })
    const result = app.delivery.control(here, { id: row!.id, action: 'stop' })
    await settled()
    source.release()
    expect(await result).toEqual({ ok: true })
    await vi.waitFor(async () => expect(await rows(here)).toMatchObject([canceled]), patience)
    expect(running()).toBe(0)
  })

  it('beendet einen schon reservierten Start abgebrochen, ohne den Anbieter zu rufen, auch nach einem Neustart', async () => {
    source.hold()
    open(here, [messageTo(0)])
    await vi.waitFor(() => expect(asked).toHaveBeenCalledWith('source'), patience)
    const result = stop()
    source.release()
    expect(await result).toEqual({ ok: true })
    await vi.waitFor(async () => expect(await rows(here)).toMatchObject([canceled]), patience)
    await restart()
    open(here, [messageTo(0)])
    await resume(here)
    await settled()
    expect(await rows(here)).toMatchObject([canceled])
    expect(app.turns).toEqual([])
  })

  it('lässt nichts still weiterlaufen, wenn sich die Pause nicht speichern lässt, und wiederholt danach nichts', async () => {
    open(here, [messageTo(0)])
    await started(1)
    login.hold()
    asked.mockClear()
    app.post(here, [messageTo(0), messageTo(1)])
    await vi.waitFor(() => expect(asked).toHaveBeenCalledWith('login'), patience)
    full = true
    const result = stop()
    expect(running()).toBe(0)
    login.release()
    expect(await result).toEqual({ reason: 'unavailable' })
    app.post(here, [messageTo(0), messageTo(1), messageTo(2)])
    await settled()
    expect(app.turns).toHaveLength(1)
    expect(app.delivery.runningCount()).toBe(0)
    full = false
    await restart()
    open(here, [messageTo(0), messageTo(1)])
    await started(1)
    expect(app.turns[0]!.input.agentId).toBe(names[1])
    expect(await rows(here)).toMatchObject([{ status: 'uncertain', reason: 'interrupted' }, { status: 'running' }])
  })

  it.each([1, 2, 3, 4, 5, 6])('hält das in zufälliger Folge ein (Startwert %i)', async (seed) => {
    let state = seed
    const random = (below: number) => (state = (state * 48271) % 2147483647) % below
    const gates = [login, source, saving]
    const messages: InboxMessage[] = []
    let stoppedAt: number | undefined
    const pending: Promise<unknown>[] = []
    const steps = [
      () => {
        messages.push(messageTo(messages.length))
        app.post(here, [...messages])
      },
      () => app.turns[random(app.turns.length || 1)]?.finish(),
      () => gates[random(3)]!.hold(),
      () => gates[random(3)]!.release(),
      () => {
        pending.push(stop())
        expect(running()).toBe(0)
        stoppedAt = app.turns.length
      },
      () => {
        stoppedAt = undefined
        pending.push(resume(here))
      }
    ]
    open(here, [])
    for (let step = 0; step < 60; step++) {
      steps[random(steps.length)]!()
      await new Promise((resolve) => setTimeout(resolve, random(6)))
      if (stoppedAt !== undefined) expect(app.turns).toHaveLength(stoppedAt)
    }
    for (const each of gates) each.release()
    await Promise.all([...pending, resume(here)])
    await vi.waitFor(async () => {
      for (const turn of app.turns) turn.finish()
      const all = await rows(here)
      expect(all).toHaveLength(messages.length)
      expect(
        all.filter(({ status }) => status !== 'completed' && status !== 'canceled' && status !== 'uncertain')
      ).toEqual([])
    }, patience)
    const ids = app.turns.map(({ input }) => input.deliveryId)
    expect(new Set(ids).size).toBe(ids.length)
    expect(app.turns.filter(({ aborts }) => aborts > 1)).toEqual([])
    expect((await rows(here)).filter(({ attempt }) => attempt !== 1)).toEqual([])
  })
})
