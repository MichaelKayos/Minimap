import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAutopilot } from '@src/main/autopilot/watcher'
import type { RemoteClaim } from '@src/shared/autopilot/queue'
import { SETTLE_MS } from '@src/shared/autopilot/watch'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import { session } from '../../builders'
import { ENV, path, settled, ticket, world, worktreeOf } from './watcher-world'

/** Hält jemand außerhalb dieses Prozesses das Ticket (workflows/28)? Ein anderer Rechner oder ein Autopilot ohne Fenster. */

const one = path('01')
const PREPARE_MS = 20 * 60_000

describe('ein anderer Rechner (ADR 0029)', () => {
  const claim: RemoteClaim = { feature: 'f', number: '01', branch: 'minimap/f/01-t', time: 1_000 }

  async function setup() {
    const w = world()
    const remote = { claims: [claim] }
    const sync = vi.fn(async () => ({ remote: 'origin', claims: remote.claims }))
    w.deps.sync = sync
    w.board.tickets = [ticket('01')]
    w.open()
    await settled()
    return { w, remote, sync, held: () => w.autopilot.ticketHeld(ENV, one, async () => false) }
  }
  type Setup = Awaited<ReturnType<typeof setup>>
  /** Der Autopilot ist an und holte vor dem Abholen. */
  async function fetched({ w, sync }: Setup) {
    w.configure({ on: true })
    await settled()
    expect(sync).toHaveBeenCalled()
  }

  it('gibt frei, solange nichts bekannt ist, und fragt dafür nicht selbst', async () => {
    const it = await setup()
    expect(await it.held()).toBe('free')
    expect(it.sync).not.toHaveBeenCalled()
  })

  it('hält das Ticket, dessen Branch zuletzt auf dem Remote lag, auch nach sieben Tagen', async () => {
    const it = await setup()
    await fetched(it)
    expect(it.w.start).not.toHaveBeenCalled()
    expect(await it.held()).toBe('remote')
    it.w.tick(8 * 24 * 60 * 60_000)
    expect(await it.held()).toBe('remote')
    const calls = it.sync.mock.calls.length
    await it.held()
    expect(it.sync).toHaveBeenCalledTimes(calls)
  })

  it('gilt nicht für andere Tickets', async () => {
    const it = await setup()
    it.remote.claims = [{ ...claim, number: '02' }]
    it.w.board.tickets = [ticket('01', { stage: 'build' }), ticket('02')]
    await fetched(it)
    expect(await it.held()).toBe('free')
  })

  it('zählt nicht mit dem eigenen Worktree auf diesem Branch; ohne gemeldete Worktrees ist es offen', async () => {
    const it = await setup()
    await fetched(it)
    it.w.known.worktrees = false
    expect(await it.held()).toBe('unknown')
    it.w.known.worktrees = true
    it.w.worktrees.push(worktreeOf('01'))
    expect(await it.held()).toBe('free')
  })

  it('zählt nicht mehr, sobald der Autopilot hier aus ist: Der Stand veraltet dann', async () => {
    const it = await setup()
    await fetched(it)
    it.w.configure({ on: false })
    await settled()
    expect(await it.held()).toBe('free')
  })
})

describe('ein Autopilot in einem anderen Prozess (ADR 0030)', () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] }))
  afterEach(() => void vi.useRealTimers())

  async function setup(locked = true) {
    const w = world()
    const lock = { locked }
    const locks = {
      busy: vi.fn(() => lock.locked),
      acquire: vi.fn(() => !lock.locked),
      release: vi.fn(),
      dispose: vi.fn()
    }
    const autopilot = createAutopilot({ ...w.deps, locks })
    w.board.tickets = [ticket('01')]
    autopilot.attach(ENV, fakePage(1))
    await settled()
    return { w, lock, locks, held: () => autopilot.ticketHeld(ENV, one, async () => false) }
  }

  it('lässt warten, solange er das Ticket gerade starten könnte, aber nicht ewig', async () => {
    const { w, held } = await setup()
    expect(await held()).toBe('headless')
    w.tick(SETTLE_MS - 1)
    expect(await held()).toBe('headless')
    w.tick(1)
    expect(await held()).toBe('free')
    // Eine spätere Frage ist ein neues Ereignis.
    w.tick(SETTLE_MS)
    expect(await held()).toBe('headless')
  })

  it('wartet länger, solange ein neuer Worktree des Tickets vorbereitet werden könnte', async () => {
    const { w, held } = await setup()
    w.worktrees.push({ ...worktreeOf('01'), since: 1_000 })
    w.tick(PREPARE_MS - 1)
    expect(await held()).toBe('headless')
    w.tick(1)
    await held()
    w.tick(SETTLE_MS)
    expect(await held()).toBe('free')
  })

  it('hält das Ticket, sobald sein Start im Verlauf steht', async () => {
    const { w, held } = await setup()
    w.deps.runs.update(ENV, () => [{ ticket: one, sessionId: sid('s-1'), start: 1_000, result: 'running' }])
    expect(await held()).toBe('held')
  })

  it.each<[string, (w: ReturnType<typeof world>) => void]>([
    ['sein Feature nicht markiert ist', (w) => (w.board.autopilot = false)],
    ['es nicht in der Auslöserspalte steht', (w) => (w.board.tickets = [ticket('01', { stage: 'clarify' })])],
    [
      'er angehalten hat',
      (w) => w.deps.store.saveMemory(ENV, { streak: 3, paused: { reason: 'start-failures', at: 1 }, failures: [] })
    ],
    [
      'sein Start zuletzt scheiterte',
      (w) =>
        w.deps.store.saveMemory(ENV, { streak: 1, failures: [{ ticket: one, reason: 'worktree-failed', at: 1_000 }] })
    ],
    [
      'der letzte Lauf an der Grenze endete',
      (w) =>
        void w.deps.runs.update(ENV, () => [
          { ticket: one, sessionId: sid('s-1'), start: 1_000, end: 1_000, result: 'limit-stopped' }
        ])
    ]
  ])('wartet nicht, wenn er das Ticket nicht nähme, weil %s', async (_why, change) => {
    const { w, held } = await setup()
    change(w)
    expect(await held()).toBe('free')
  })

  it('zählt die beendete Session eines früheren Laufs nicht als Halter: Er könnte das Ticket wieder holen', async () => {
    const { w, held } = await setup()
    w.board.tickets = [ticket('01', { sessions: [sid('s-1')] })]
    w.sessions.push(session({ id: 's-1', status: 'ended', location: 'nowhere' }))
    expect(await held()).toBe('headless')
  })

  it('wartet nicht ohne fremde Sperre und nicht mehr, wenn sie frei wird; die Frage selbst rührt sie nicht an', async () => {
    expect(await (await setup(false)).held()).toBe('free')
    const { lock, locks, held } = await setup()
    const calls = () => locks.busy.mock.calls.length + locks.acquire.mock.calls.length
    const before = calls()
    expect(await held()).toBe('headless')
    expect(calls()).toBe(before)
    lock.locked = false
    vi.advanceTimersByTime(2_000)
    expect(await held()).toBe('free')
  })
})
