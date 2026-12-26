/** Übergebene Pull Requests abarbeiten (remote-control/24): Ablauf mit nachgestelltem GitHub und Sessions im Speicher. */
import { describe, expect, it, vi } from 'vitest'
import { createAutopilotStore } from '@src/main/adapters/app-data/autopilot-store'
import { handedWatch, type HandedPullDependencies } from '@src/main/autopilot/handed-pulls'
import type { HandedPulls } from '@src/main/ports/handed-pulls'
import type { LaunchOutcome } from '@src/main/autopilot/folder-starts'
import type { TicketStartSettings } from '@src/main/autopilot/start-ticket'
import { DEFAULT_AUTOPILOT } from '@src/shared/autopilot/config'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import type { Session, StopSessionResult } from '@src/shared/session'
import { memoryAppData } from '@tests/fakes/app-data'
import { sid } from '@tests/fakes/session-id'
import { session, ticket } from '../../builders'

const root = absolutePath('/repo')
const tree = absolutePath('/wt/pr')
const MINUTE = 60_000

/** Was alle Rechner gemeinsam sehen. */
function hub(waiting = [12]) {
  return {
    waiting,
    owner: new Map<number, string>(),
    shown: new Map<number, string>(),
    pushed: true,
    online: true,
    queries: 0
  }
}

function computer(shared = hub(), appData = memoryAppData().appData) {
  const store = createAutopilotStore(appData, { error: vi.fn() }, 'posix')
  const look = { on: true, free: true, open: true }
  const sessions: Session[] = []
  const tickets = new Map(['01', '02'].map((number) => [`f/issues/${number}-t.md`, { built: false, comments: '' }]))
  let clock = 1e6
  const answer = <T>(value: T) => (shared.online ? value : undefined)
  const pulls: HandedPulls = {
    waiting: async () => {
      shared.queries++
      return answer(shared.waiting.filter((number) => !shared.owner.has(number)))
    },
    claim: async (_root, number, claim) => {
      if (!shared.online) return undefined
      if (!shared.owner.has(number)) shared.owner.set(number, claim)
      if (shared.owner.get(number) !== claim) return { reason: 'taken' }
      return { value: { number, branch: 'csv', head: 'a', description: '' } }
    },
    state: async (_root, number) => {
      shared.queries++
      if (!shared.waiting.includes(number)) return answer('ended' as const)
      return answer(shared.shown.get(number) === 'question' ? ('question' as const) : ('running' as const))
    },
    show: async (_root, number, state) => {
      if (shared.online) shared.shown.set(number, state)
      return shared.online
    },
    release: async (_root, number, _claim, finished) => {
      shared.owner.delete(number)
      shared.shown.delete(number)
      if (finished) shared.waiting = shared.waiting.filter((one) => one !== number)
      return true
    },
    fetch: async () => answer('a'.repeat(40)),
    start: async () => undefined,
    pushed: async () => answer(shared.pushed),
    advance: vi.fn<HandedPulls['advance']>(async () => true)
  }
  const deps = {
    pulls,
    worktree: vi.fn<HandedPullDependencies['worktree']>(async () => tree),
    tickets: vi.fn(async () => [...tickets.keys()]),
    ticket: async (_root: AbsolutePath, _worktree: AbsolutePath, path: string) => {
      const found = tickets.get(path)
      return found && { ticket: ticket({ path, comments: found.comments }), built: found.built }
    }
  }
  const start = vi.fn(
    async (_root: AbsolutePath, _path: string, _settings: TicketStartSettings): Promise<LaunchOutcome> => {
      const id = `s-${start.mock.calls.length}`
      sessions.push(session({ id, status: 'running', worktree: tree }))
      return { sessionId: sid(id), worktree: tree }
    }
  )
  const stop = vi.fn(async (id: string): Promise<StopSessionResult> => {
    for (const one of sessions) if (one.id === id) one.status = 'ended'
    return { ok: true, stopped: true }
  })
  const wakes: number[] = []
  let touched = false
  const guarded = {
    ...store,
    config: () => ({ ...DEFAULT_AUTOPILOT, on: look.on }),
    writing: async <T>(_root: string, work: () => Promise<T>) => work(),
    reached: vi.fn()
  }
  const watch = handedWatch(deps, {
    store: guarded,
    start,
    stopSession: stop,
    now: () => clock,
    later: (ms) => {
      wakes.push(ms)
      return () => {}
    },
    platform: 'posix',
    log: { error: vi.fn() },
    touch: () => (touched = true)
  })
  /** Der Wächter liest, bis sich nichts mehr tut. */
  async function read(ms = 0) {
    clock += ms
    do {
      touched = false
      const { free } = look
      watch.look(root, { config: guarded.config(), sessions, free, open: () => look.open })
      await new Promise((resolve) => setTimeout(resolve))
    } while (touched)
  }
  /** Die laufende Session beendet ihr Ticket. */
  function finish(path: string, part: { built?: boolean; comments?: string } = { built: true }) {
    Object.assign(tickets.get(path)!, part)
    for (const one of sessions) one.status = 'ended'
  }
  const jobs = () => store.handed(root)
  return {
    shared,
    appData,
    look,
    sessions,
    tickets,
    deps,
    pulls,
    start,
    stop,
    read,
    finish,
    jobs,
    wakes,
    reached: guarded.reached,
    holds: (path: string) => watch.holds(root, path)
  }
}
const [first, second] = ['f/issues/01-t.md', 'f/issues/02-t.md'] as const

describe('Arbeit', () => {
  it('beansprucht, baut Ticket für Ticket im eigenen Worktree und löst die Übergabe am Ende', async () => {
    const { shared, read, start, finish, deps, jobs } = computer()
    await read()
    expect(shared.shown.get(12)).toBe('running')
    expect(deps.worktree).toHaveBeenCalledExactlyOnceWith(root, 'a'.repeat(40))
    expect(start).toHaveBeenCalledOnce()
    expect(start.mock.calls[0]!.slice(1)).toMatchObject([
      first,
      { prepare: true, place: { worktree: tree, branch: 'csv', number: 12 } }
    ])
    await read(MINUTE)
    expect(start).toHaveBeenCalledOnce()
    finish(first)
    await read()
    expect(start.mock.calls[1]![1]).toBe(second)
    expect(start.mock.calls[1]![2]).not.toHaveProperty('prepare')
    finish(second)
    await read()
    expect([shared.waiting, shared.owner.size, jobs()]).toEqual([[], 0, []])
  })

  it('macht von zwei Rechnern nur einer', async () => {
    const shared = hub()
    const [a, b] = [computer(shared), computer(shared)]
    await Promise.all([a.read(), b.read()])
    await Promise.all([a.read(MINUTE), b.read(MINUTE)])
    expect(a.start.mock.calls.length + b.start.mock.calls.length).toBe(1)
    expect((a.jobs()?.length ?? 0) + (b.jobs()?.length ?? 0)).toBe(1)
  })

  it('geht nach einem Neustart mit demselben Anspruch weiter und startet nichts doppelt', async () => {
    const before = computer()
    await before.read()
    const after = computer(before.shared, before.appData)
    after.sessions.push(...before.sessions)
    await after.read(MINUTE)
    expect(after.start).not.toHaveBeenCalled()
    after.finish(first)
    await after.read()
    expect(after.start).toHaveBeenCalledOnce()
    expect(after.deps.worktree).not.toHaveBeenCalled()
  })

  it('findet eine Session wieder, deren Start die App nicht mehr mitbekam', async () => {
    const { read, start, sessions, finish } = computer()
    start.mockImplementationOnce(async () => ({ reason: 'start-failed', launched: true, worktree: tree }))
    await read()
    sessions.push(session({ id: 'spaet', status: 'running', worktree: tree }))
    await read(1_000)
    finish(first)
    await read()
    expect(start.mock.calls.map(([, path]) => path)).toEqual([first, second])
  })

  it('wartet auf einen freien Platz und hält sich an ausgeschaltet', async () => {
    const { read, start, look, shared } = computer()
    look.free = false
    await read()
    expect([start.mock.calls.length, shared.owner.size]).toEqual([0, 0])
    look.free = true
    await read(MINUTE)
    expect(start).toHaveBeenCalledOnce()
  })

  it('fragt GitHub ausgeschaltet gar nicht und sonst höchstens einmal je Minute', async () => {
    const { read, look, shared, wakes } = computer(hub([]))
    look.on = false
    await read()
    await read(10 * MINUTE)
    expect([shared.queries, wakes]).toEqual([0, []])
    look.on = true
    await read()
    await read(1_000)
    expect([shared.queries, wakes]).toEqual([1, [MINUTE]])
  })
})

describe('Braucht dich', () => {
  it('bei einer neuen Frage; danach ist der nächste Pull Request dran', async () => {
    const { read, finish, shared, start, tickets } = computer(hub([12, 13]))
    tickets.get(first)!.comments = '**Frage:** Alt?'
    await read()
    finish(first, { comments: '**Frage:** Alt?\n\n**Frage:** Welches Format?' })
    await read(MINUTE)
    expect(shared.shown.get(12)).toBe('question')
    expect(start.mock.calls.map(([, , { place }]) => place?.number)).toEqual([12, 13])
  })

  it('arbeitet mit dem gepushten Stand weiter, wenn jemand die Frage wegnimmt', async () => {
    const { read, finish, shared, start, pulls } = computer()
    await read()
    finish(first, { comments: '**Frage:** Welches Format?' })
    await read()
    await read(MINUTE)
    expect(start).toHaveBeenCalledOnce()
    shared.shown.set(12, 'running')
    await read(MINUTE)
    expect(pulls.advance).toHaveBeenCalledExactlyOnceWith(tree, 'csv')
    expect(start).toHaveBeenCalledTimes(2)
  })

  it('wenn ein Ticket nicht gebaut oder nicht gepusht ist', async () => {
    const stuck = computer()
    await stuck.read()
    stuck.finish(first, {})
    await stuck.read()
    expect(stuck.shared.shown.get(12)).toBe('question')
    const local = computer()
    await local.read()
    local.shared.pushed = false
    local.finish(first)
    await local.read()
    expect(local.shared.shown.get(12)).toBe('question')
  })

  it('wenn der Push fehlt; danach bringt ihn dasselbe Ticket nach, auch wenn es gebaut ist', async () => {
    const { read, finish, shared, start } = computer()
    await read()
    shared.pushed = false
    finish(first)
    await read()
    expect(shared.shown.get(12)).toBe('question')
    shared.shown.set(12, 'running')
    await read(MINUTE)
    expect(start.mock.calls.map(([, path]) => path)).toEqual([first, first])
    shared.pushed = true
    finish(first)
    await read()
    expect(start.mock.calls.map(([, path]) => path)).toEqual([first, first, second])
  })

  it('meldet nie fertig, solange auf GitHub etwas fehlt', async () => {
    const { read, tickets, shared, start, jobs } = computer()
    for (const one of tickets.values()) one.built = true
    shared.pushed = false
    await read()
    expect([start.mock.calls.length, shared.shown.get(12), shared.waiting]).toEqual([0, 'question', [12]])
    shared.shown.set(12, 'running')
    await read(MINUTE)
    expect(start.mock.calls[0]![1]).toBe(second)
    expect(jobs()).toHaveLength(1)
  })

  it('arbeitet nach der Antwort auch weiter, wenn beide Seiten Neues haben, und wartet ohne Verbindung', async () => {
    const { read, finish, shared, start, pulls } = computer()
    await read()
    finish(first, { comments: '**Frage:** Welches Format?' })
    await read()
    shared.shown.set(12, 'running')
    vi.mocked(pulls.advance).mockResolvedValueOnce(undefined).mockResolvedValueOnce(false)
    await read(MINUTE)
    expect(start).toHaveBeenCalledOnce()
    await read(MINUTE)
    expect(start).toHaveBeenCalledTimes(2)
  })

  it('wartet ohne Fehlstart, solange ein Workflow oder ein eigener Lauf das Ticket hält', async () => {
    const { read, start, shared, holds } = computer()
    start.mockImplementation(async () => ({ reason: 'workflow' }))
    for (let round = 0; round < 5; round++) await read(MINUTE)
    expect(start.mock.calls.length).toBeGreaterThan(3)
    expect(shared.shown.get(12)).toBe('running')
    expect([holds(first), holds('f/issues/09-t.md')]).toEqual([true, false])
  })

  it('stoppt an der Zeitgrenze und erst nach längerer Ruhe, nie eine zweite Session daneben', async () => {
    const late = computer()
    await late.read()
    await late.read(121 * MINUTE)
    expect(late.stop).toHaveBeenCalledOnce()
    expect(late.shared.shown.get(12)).toBe('question')
    const idle = computer()
    await idle.read()
    idle.sessions[0]!.status = 'free'
    idle.tickets.get(first)!.built = true
    await idle.read()
    await idle.read(MINUTE)
    expect(idle.stop).not.toHaveBeenCalled()
    await idle.read(3 * MINUTE)
    expect(idle.stop).toHaveBeenCalledOnce()
    expect(idle.start).toHaveBeenCalledTimes(2)
  })

  it('nach dem dritten Fehlstart, mit Pause dazwischen', async () => {
    const { read, start, shared } = computer()
    start.mockImplementation(async () => ({ reason: 'start-failed', worktree: tree }))
    await read()
    await read(1_000)
    expect(start).toHaveBeenCalledOnce()
    await read(MINUTE)
    await read(MINUTE)
    expect(start).toHaveBeenCalledTimes(3)
    expect(shared.shown.get(12)).toBe('question')
  })
})

describe('Ende', () => {
  it('stoppt die Session, wenn der Pull Request geschlossen ist', async () => {
    const { read, stop, shared, jobs } = computer()
    await read()
    shared.waiting = []
    await read(MINUTE)
    expect(stop).toHaveBeenCalledOnce()
    expect(jobs()).toEqual([])
  })

  it('überlässt ihn anderen, wenn sich hier kein Worktree anlegen lässt', async () => {
    const { read, deps, shared, start } = computer()
    deps.worktree.mockResolvedValue(undefined)
    for (let round = 0; round < 4; round++) await read(MINUTE)
    expect(deps.worktree).toHaveBeenCalledTimes(3)
    expect([shared.owner.size, shared.waiting, start.mock.calls.length]).toEqual([0, [12], 0])
  })

  it('beginnt nichts, wenn sich die gespeicherten Ansprüche nicht lesen lassen', async () => {
    const { appData } = memoryAppData({ 'autopilot.json': { '/repo': { handed: [{ number: 'x' }] } } })
    const { read, shared, jobs } = computer(hub(), appData)
    await read()
    expect([jobs(), shared.queries]).toEqual([undefined, 0])
  })
})
