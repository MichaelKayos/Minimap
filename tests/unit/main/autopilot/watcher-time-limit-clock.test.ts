import { describe, expect, it, vi } from 'vitest'
import { createAutopilot } from '@src/main/autopilot/watcher'
import type { AutopilotRun } from '@src/shared/autopilot/runs'
import type { Session } from '@src/shared/session'
import { session } from '../../builders'
import {
  after,
  ENV,
  memoryOf,
  path,
  running,
  runsOf,
  settled,
  started,
  ticket,
  world,
  type World
} from './watcher-world'

const MINUTE = 60_000
const LIMIT_MS = 120 * MINUTE

/** Eine neue App auf denselben Daten, ohne Fenster; `fields` ändert ihre Session. */
function restarted(before: World, fields: Partial<Session> = {}): World {
  const w = world(before.appData)
  w.board.tickets = before.board.tickets
  w.worktrees.push(...before.worktrees)
  w.sessions.push(...before.sessions.map((one) => ({ ...one, ...fields })))
  return w
}

const update = (w: World, fields: Partial<AutopilotRun>) =>
  w.deps.runs.update(ENV, (runs) => runs.map((run) => ({ ...run, ...fields })))

/** Die Sperre eines Ordners, die niemand sonst hält, mit ihrem Verlauf. */
function freeLock() {
  const log: string[] = []
  const locks = {
    busy: () => false,
    acquire: () => log.push('acquire') > 0,
    release: () => void log.push('release'),
    dispose: () => {}
  }
  return { log, locks }
}

describe('Nur Arbeitszeit zählt', () => {
  it('stoppt nach langem Warten nicht gleich nach der Antwort, sondern erst nach dem Rest', async () => {
    const w = await running()
    w.tick(100 * MINUTE)
    w.sessions[0]!.status = 'needs-you'
    await w.listed()
    await settled()
    w.tick(10 * LIMIT_MS)
    w.sessions[0]!.status = 'running'
    await w.listed()
    await settled()
    expect(w.stop).not.toHaveBeenCalled()
    const wake = w.wakes.findLast(({ cancelled }) => !cancelled)!
    expect(wake.ms).toBe(20 * MINUTE)
    w.tick(20 * MINUTE)
    wake.run()
    await settled()
    expect(w.stop).toHaveBeenCalledTimes(1)
    expect(w.noteLimit).toHaveBeenCalledWith('/wt/f-01', path('01'), 120)
  })

  it('behält die Uhr über einen Neustart; eine Frage über Nacht zählt nicht', async () => {
    const before = await running()
    before.close()
    const w = restarted(before, { status: 'needs-you', lastActivity: 1_000 + 30 * MINUTE })
    w.tick(10 * LIMIT_MS)
    w.open()
    await settled()
    w.sessions[0]!.status = 'running'
    await after(w, MINUTE)
    await after(w, 89 * MINUTE)
    expect(w.stop).not.toHaveBeenCalled()
    await after(w, MINUTE)
    expect(w.stop).toHaveBeenCalledTimes(1)
  })

  it('lässt einem alten Lauf ohne Uhr nach der ersten Lesung die halbe Grenze', async () => {
    const before = await running()
    before.close()
    update(before, { clock: undefined })
    const w = restarted(before)
    w.tick(5 * LIMIT_MS)
    w.open()
    await settled()
    await after(w, LIMIT_MS / 2 - 1)
    expect(w.stop).not.toHaveBeenCalled()
    await after(w, 1)
    expect(w.stop).toHaveBeenCalledTimes(1)
  })
})

describe('Ausgeschaltet, ohne Dialog', () => {
  it('stoppt einen offenen Lauf an der Grenze, startet nichts und liest danach nicht mehr', async () => {
    const w = await running(['01', '02'])
    w.configure({ on: false })
    await settled()
    const wake = w.wakes.findLast(({ cancelled }) => !cancelled)!
    expect(wake.ms).toBe(LIMIT_MS)
    w.tick(LIMIT_MS)
    wake.run()
    await settled()
    expect(runsOf(w)).toEqual([expect.objectContaining({ result: 'limit-stopped' })])
    expect(started(w.start)).toEqual([path('01')])
    const reads = w.reads()
    await after(w, MINUTE)
    expect(w.reads()).toBe(reads)
  })

  it('beginnt mit dem Öffnen des Fensters und hält die Sperre nur für den Stopp', async () => {
    const before = await running()
    before.configure({ on: false })
    await settled()
    before.close()
    const w = restarted(before)
    const { log, locks } = freeLock()
    w.stop.mockImplementationOnce(async () => {
      log.push('stop')
      w.sessions.length = 0
      return { ok: true, stopped: true }
    })
    const pilot = createAutopilot({ ...w.deps, locks })
    w.tick(LIMIT_MS)
    const page = w.open()
    w.close()
    pilot.attach(ENV, page)
    await settled()
    expect(log).toEqual(['acquire', 'stop', 'release'])
    pilot.dispose()
  })
})

describe('Frischer Stand vor jedem Stopp', () => {
  it('stoppt nicht, wenn die Session seit der Lesung wartet, und schreibt das neue Wort', async () => {
    const w = await running()
    const { sessionsOf } = w.deps
    w.deps.sessionsOf = async (root, fresh) => {
      if (fresh) w.sessions[0] = { ...w.sessions[0]!, status: 'needs-you' }
      return [...(await sessionsOf(root, fresh))!]
    }
    await after(w, LIMIT_MS)
    expect(w.stop).not.toHaveBeenCalled()
    expect(runsOf(w)).toEqual([expect.objectContaining({ result: 'needs-you' })])
  })

  it.each(['deciding', 'in-review'] as const)(
    'lässt den zweiten Lauf, der während des ersten Stopps %s ist',
    async (word) => {
      const w = await running(['01', '02'], 2)
      w.succeed('02')
      await settled()
      w.stop.mockImplementationOnce(async () => {
        w.sessions[0]!.status = 'ended'
        if (word === 'deciding') w.deciding.push('s-02')
        else w.board.tickets = w.board.tickets.map((one) => (one.number === '02' ? { ...one, stage: 'verify' } : one))
        return { ok: true, stopped: true }
      })
      await after(w, LIMIT_MS)
      expect(w.stop.mock.calls).toEqual([['s-01']])
      const second = runsOf(w)[1]!
      expect(second.result).toBe(word === 'deciding' ? 'running' : 'in-review')
    }
  )

  it('stoppt nicht nach alten Angaben, wenn das Nachlesen scheitert, und sieht nach einer Minute wieder nach', async () => {
    const w = await running()
    const { sessionsOf } = w.deps
    w.deps.sessionsOf = async (root, fresh) => (fresh ? undefined : sessionsOf(root))
    await after(w, LIMIT_MS)
    expect(w.stop).not.toHaveBeenCalled()
    w.deps.sessionsOf = sessionsOf
    const wake = w.wakes.findLast(({ cancelled }) => !cancelled)!
    expect(wake.ms).toBe(MINUTE)
    w.tick(MINUTE)
    wake.run()
    await settled()
    expect(w.stop).toHaveBeenCalledTimes(1)
  })
})

describe('Die Lesung an der Frist scheitert', () => {
  it.each([
    ['die Sessions werfen', (w: World, bad: boolean) => (w.broken.sessions = bad)],
    ['die Sessions sind unbekannt', (w: World, bad: boolean) => (w.known.sessions = !bad)],
    ['das Board ist nicht lesbar', (w: World, bad: boolean) => (w.broken.board = bad)],
    ['die Worktrees sind unbekannt', (w: World, bad: boolean) => (w.known.worktrees = !bad)]
  ])('sieht nach einer Minute wieder nach und stoppt dann: %s', async (_case, set) => {
    const w = await running()
    w.configure({ on: false })
    await settled()
    const wake = () => w.wakes.findLast(({ cancelled }) => !cancelled)!
    set(w, true)
    w.tick(LIMIT_MS)
    wake().run()
    await settled()
    expect(wake().ms).toBe(MINUTE)
    w.tick(MINUTE)
    wake().run()
    await settled()
    expect(w.stop).not.toHaveBeenCalled()
    set(w, false)
    w.tick(MINUTE)
    wake().run()
    await settled()
    expect(w.stop).toHaveBeenCalledTimes(1)
  })

  it('stoppt auch, wenn der Inkrementplan fehlt, und startet ohne ihn nichts', async () => {
    const w = await running(['01', '02'])
    w.deps.increments = async () => undefined
    await after(w, LIMIT_MS)
    expect(w.stop).toHaveBeenCalledTimes(1)
    expect(runsOf(w)).toEqual([expect.objectContaining({ result: 'limit-stopped' })])
    expect(started(w.start)).toEqual([path('01')])
  })
})

describe('Das Fenster schließt während der Lesung', () => {
  /** Ein Wächter mit Sperre an der Grenze, dessen Lesung am Board wartet, bis `go` sie weiterlässt. */
  async function reading() {
    const before = await running(['01', '02'], 2)
    before.succeed('02')
    await settled()
    before.close()
    const w = restarted(before)
    const { log, locks } = freeLock()
    const { boardOf } = w.deps
    let go = () => {}
    const waiting = new Promise<void>((resolve) => (go = resolve))
    w.deps.boardOf = async (...args) => {
      await waiting
      return boardOf(...args)
    }
    const pilot = createAutopilot({ ...w.deps, locks })
    w.tick(LIMIT_MS)
    const page = w.open()
    w.close()
    pilot.attach(ENV, page)
    await settled()
    return { w, log, go, pilot }
  }

  it('nimmt danach keine Sperre mehr und stoppt nichts', async () => {
    const { w, log, go, pilot } = await reading()
    w.close()
    go()
    await settled()
    expect(w.stop).not.toHaveBeenCalled()
    expect(log).toEqual(['acquire', 'release'])
    pilot.dispose()
  })

  it('gibt die Sperre nach dem laufenden Stopp frei und stoppt den nächsten Lauf nicht', async () => {
    const { w, log, go, pilot } = await reading()
    w.stop.mockImplementationOnce(async () => {
      w.sessions[0]!.status = 'ended'
      w.close()
      return { ok: true, stopped: true }
    })
    go()
    await settled()
    expect(w.stop.mock.calls).toEqual([['s-01']])
    expect(log).toEqual(['acquire', 'release'])
    pilot.dispose()
  })
})

it('schreibt die Zeile einmal, wenn das Fenster während des Stopps neu lädt', async () => {
  const w = await running()
  let stopped = () => {}
  w.stop.mockImplementationOnce(async () => {
    Object.assign(w.sessions[0]!, { status: 'ended', location: 'nowhere' })
    await new Promise<void>((resolve) => (stopped = resolve))
    return { ok: true, stopped: true }
  })
  await after(w, LIMIT_MS)
  w.close()
  w.open()
  await settled()
  expect(runsOf(w)).toEqual([expect.objectContaining({ result: 'limit-stopped' })])
  stopped()
  await settled()
  expect(w.noteLimit).toHaveBeenCalledTimes(1)
  expect(memoryOf(w).stopping).toBeUndefined()
})

describe('Die App endet zwischen Stopp und Verlauf', () => {
  /** Der Stopp beginnt, und die App endet, bevor er zurückkommt. */
  async function interrupted(): Promise<World> {
    const w = await running()
    w.stop.mockImplementationOnce(() => new Promise(() => {}))
    await after(w, LIMIT_MS)
    expect(memoryOf(w).stopping).toEqual([{ ticket: path('01'), start: 1_000, minutes: 120 }])
    expect(runsOf(w)[0]!.end).toBeUndefined()
    return w
  }

  it.each([true, false])(
    'schließt die nächste Lesung ihn als Grenzstopp ab (Session noch gelistet: %s)',
    async (listed) => {
      const w = restarted(await interrupted(), { status: 'ended', location: 'nowhere' })
      if (!listed) w.sessions.length = 0
      w.tick(2 * LIMIT_MS)
      w.open()
      await settled()
      expect(w.stop).not.toHaveBeenCalled()
      expect(runsOf(w)).toEqual([expect.objectContaining({ result: 'limit-stopped', limit: 'time' })])
      expect(w.noteLimit).toHaveBeenCalledWith('/wt/f-01', path('01'), 120)
      expect(memoryOf(w).stopping).toBeUndefined()
      expect(started(w.start)).toEqual([])
    }
  )

  it('stoppt noch einmal, wenn die Session trotzdem noch arbeitet', async () => {
    const w = restarted(await interrupted())
    w.tick(2 * LIMIT_MS)
    w.open()
    await settled()
    expect(w.stop).toHaveBeenCalledTimes(1)
    expect(memoryOf(w).stopping).toBeUndefined()
  })

  it('wartet bei unbekanntem Status und vergisst den Stopp, wenn die Session wartet', async () => {
    const w = restarted(await interrupted(), { status: undefined })
    w.open()
    await settled()
    expect(memoryOf(w).stopping).toHaveLength(1)
    w.sessions[0]!.status = 'needs-you'
    await after(w, 1)
    expect(memoryOf(w).stopping).toBeUndefined()
    expect(runsOf(w)).toEqual([expect.objectContaining({ result: 'needs-you' })])
  })
})

it('nimmt einem laufenden PR-Auftrag die Sperre nicht weg', async () => {
  const w = world()
  w.board.tickets = ['01', '02'].map((number) => ticket(number, { hash: `h${number}` }))
  const { log, locks } = freeLock()
  const pilot = createAutopilot({ ...w.deps, locks })
  const page = w.open()
  w.close()
  pilot.attach(ENV, page)
  // Ein arbeitender Lauf an 01, schon über der Grenze.
  w.board.tickets[0] = ticket('01', { stage: 'build' })
  w.sessions.push(session({ id: 's-01', status: 'running', location: 'background' }))
  w.deps.runs.update(ENV, () => [
    {
      ticket: path('01'),
      sessionId: w.sessions[0]!.id,
      start: 0,
      result: 'running',
      clock: { worked: LIMIT_MS, at: 1, working: true }
    }
  ])
  const binding = { id: 'pr', contextId: 'c', head: 'h', branch: 'b' }
  let checked = () => {}
  const waiting = new Promise<void>((resolve) => (checked = resolve))
  const check = vi.fn(async () => {
    await waiting
    return { binding, paths: [path('02')], verify: async () => true }
  })
  const batch = pilot.selectPr(ENV, check, { binding, tickets: [{ path: path('02'), hash: 'h02' }] })
  pilot.dialog(ENV, page, true)
  await settled()
  expect(w.stop).toHaveBeenCalledTimes(1)
  expect(log).toEqual(['acquire'])
  checked()
  await settled()
  expect(started(w.start)).toEqual([path('02')])
  expect(await w.start.mock.calls[0]![2].selection!.eligible()).toBe(true)
  w.succeed('02')
  expect(await batch).toMatchObject({ started: [path('02')] })
  expect(log).toEqual(['acquire', 'release'])
  pilot.dispose()
})
