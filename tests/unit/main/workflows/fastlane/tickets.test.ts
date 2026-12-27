/** Der Ticket-Autopilot an der Fastlane des Rechners (workflows/89): Tickets eines Features halten sie wie Läufe. */
import { describe, expect, it } from 'vitest'
import { labels, pull } from '@tests/fakes/watched-pulls'
import { rechner, ticketAt, ticketRun } from './fastlane-harness'

const folder = (feature: string) => `.scratch/${feature}`
const slow = ticketAt('langsam', '01')
const fast = ticketAt('eilig', '01')

/** Links arbeitet ein Workflow an Pull Request 1 und der Ticket-Autopilot an `langsam`; rechts an der Fastlane `eilig`. */
async function held() {
  const office = rechner()
  const [left, right] = [office.place('links'), office.place('rechts')]
  left.state.pulls = [pull(1)]
  left.autopilot('umsetzen').run('alt', 1)
  left.state.features.set(folder('langsam'), false)
  left.state.tickets = { runs: [ticketRun('langsam', '01', 'working', office.world.now)], ready: [] }
  right.state.features.set(folder('eilig'), true)
  right.state.tickets = { runs: [ticketRun('eilig', '01', 'working', office.world.now)], ready: [] }
  await office.tick(left)
  /** Ein neuer Stand des Ticket-Autopiloten rechts. */
  const now = async (runs: ReturnType<typeof ticketRun>[], ready: string[] = [], minutes = 0) => {
    right.state.tickets = { runs, ready: ready.map((number) => ({ ...ticketAt('eilig', number), since: 1 })) }
    await office.tick(right, minutes)
  }
  return { ...office, left, right, now, run: ticketRun.bind(undefined, 'eilig') }
}

describe('Ein Ticket eines Features mit Fastlane', () => {
  it('hält Workflows und die übrigen Tickets in jeder Umgebung an', async () => {
    const { status, left, right } = await held()
    expect(status('alt')).toBe('paused')
    expect(left.lane.rests(slow)).toBe(true)
    expect(right.lane.rests(ticketAt('anderes', '01'))).toBeUndefined()
    expect(right.lane.rests(fast)).toBe(false)
    expect(left.lane.turnOf(slow)).toBe('later')
    expect(right.lane.turnOf(fast)).toBe('first')
  })

  it('gibt alles frei, wenn alle Tickets in der Prüfspalte stehen oder die Marke fällt', async () => {
    const { status, tick, left, right } = await held()
    right.state.features.set(folder('eilig'), false)
    await tick(right)
    expect(status('alt')).toBe('running')
    expect(left.lane.rests(slow)).toBe(false)
    expect(left.lane.turnOf(slow)).toBe('free')
  })

  it.each(['human', 'left'] as const)(
    'gibt alles frei, wenn keines ohne Menschen weitergeht (%s)',
    async (standing) => {
      const { status, now, run, world } = await held()
      await now([run('01', standing, world.now)])
      expect(status('alt')).toBe('running')
    }
  )

  it('hält weiter, solange ein anderes arbeitet oder gleich startet', async () => {
    const { status, now, run, world } = await held()
    await now([run('01', 'human', world.now), run('02', 'working', world.now)], [], 5)
    expect(status('alt')).toBe('paused')
    await now([run('01', 'human', world.now), run('02', 'completed', world.now)], ['03'], 5)
    expect(status('alt')).toBe('paused')
  })

  it('flattert nicht zwischen zwei Tickets und hält doch nicht für immer', async () => {
    const { status, now, run, world, left, tick } = await held()
    const done = world.now
    await now([run('01', 'completed', done)], [], 1)
    expect(status('alt')).toBe('paused')
    await now([run('01', 'completed', done)], ['02'], 10)
    expect(status('alt')).toBe('paused')
    await now([run('01', 'completed', done)], ['02'], 20)
    expect(status('alt')).toBe('running')
    for (let minute = 0; minute < 5; minute++) await tick(left, 1)
    expect(status('alt')).toBe('running')
    expect(left.controls.halts.halt).toHaveBeenCalledTimes(1)
    expect(left.lane.turnOf(slow)).toBe('free')
  })

  it('endet zwei Minuten nach dem letzten, wenn die übrigen auf andere warten', async () => {
    const { status, now, run, world } = await held()
    const done = world.now
    await now([run('01', 'completed', done)], [], 3)
    expect(status('alt')).toBe('running')
  })

  it('kommt zuerst, auch wenn noch niemand daran arbeitet', async () => {
    const { place, tick } = rechner()
    const here = place('links')
    here.state.features.set(folder('eilig'), true)
    here.state.tickets = {
      runs: [],
      ready: [
        { ...slow, since: 1 },
        { ...fast, since: 2 }
      ]
    }
    here.state.feature = false
    await tick(here)
    expect([here.lane.turnOf(fast), here.lane.turnOf(slow)]).toEqual(['first', 'free'])
  })
})

describe('Ein Pull Request mit Fastlane', () => {
  async function onPull() {
    const office = rechner()
    const here = office.place('links')
    here.state.pulls = [pull(1), pull(2, { labels: labels('fastlane'), branch: 'eilig' as never })]
    here.state.feature = false
    here.state.tickets = { runs: [ticketRun('langsam', '01', 'working', office.world.now)], ready: [] }
    here.autopilot('umsetzen').run('eilig', 2)
    await office.tick(here)
    return { ...office, here }
  }

  it('lässt die Tickets ruhen, außer denen an ihm', async () => {
    const { here } = await onPull()
    expect(here.lane.rests(slow)).toBe(true)
    expect(here.lane.rests({ ...slow, branch: 'eilig' })).toBe(false)
    expect(here.lane.turnOf({ ...slow, branch: 'eilig' })).toBe('first')
  })

  it('weckt angehaltene Tickets, wenn er fertig ist', async () => {
    const { here, tick, world } = await onPull()
    here.state.tickets = { runs: [ticketRun('langsam', '01', 'halted', world.now)], ready: [] }
    here.state.pulls = [pull(1)]
    await tick(here)
    expect(here.lane.rests(slow)).toBe(false)
  })
})

describe('Zwei Features mit Fastlane', () => {
  it('kommen nacheinander, das ältere zuerst und beide vor der übrigen Arbeit', async () => {
    const { left, right, now, run, world, tick } = await held()
    const second = ticketAt('zweites', '01')
    left.state.features.set(folder('zweites'), true)
    left.state.tickets = {
      runs: [ticketRun('langsam', '01', 'halted', world.now)],
      ready: [{ ...second, since: world.now }]
    }
    await tick(left)
    expect(left.lane.turnOf(second)).toBe('later')
    right.state.features.set(folder('eilig'), false)
    await now([run('01', 'completed', world.now)])
    expect(left.lane.turnOf(second)).toBe('first')
    expect(left.lane.rests(slow)).toBe(true)
  })

  it('weckt das angehaltene Ticket der zweiten, bevor die übrigen weitergehen', async () => {
    const { left, right, tick, world } = await held()
    left.state.features.set(folder('zweites'), true)
    left.state.tickets = {
      runs: [ticketRun('langsam', '01', 'halted', world.now), ticketRun('zweites', '01', 'halted', world.now)],
      ready: []
    }
    right.state.features.set(folder('eilig'), false)
    await tick(right)
    expect(left.lane.rests(ticketAt('zweites', '01'))).toBe(false)
    expect(left.lane.rests(slow)).toBe(true)
    await tick(left, 31)
    expect(left.lane.rests(slow)).toBe(false)
  })
})

describe('Was noch nicht feststeht', () => {
  it('startet und weckt nichts, bevor die Umgebung einmal durchgesehen ist', async () => {
    const office = rechner()
    const here = office.place('links')
    here.state.feature = false
    here.state.tickets = { runs: [], ready: [{ ...slow, since: 1 }] }
    expect(here.lane.turnOf(slow)).toBe('later')
    expect(here.lane.rests(slow)).toBeUndefined()
    office.world.unreadable = true
    await office.tick(here, 2)
    expect(here.lane.turnOf(slow)).toBe('free')
  })

  it('startet neben einer Fastlane nichts an einem Feature, nach dessen Marke noch niemand gefragt hat', async () => {
    const { left, tick } = await held()
    await tick(left, 5)
    expect(left.lane.turnOf(ticketAt('neu', '01'))).toBe('later')
  })

  it('lässt Angehaltenes nach einem Neustart eine Minute ruhen', async () => {
    const { restart, left, right, tick, world } = await held()
    left.state.tickets = { runs: [ticketRun('langsam', '01', 'halted', world.now)], ready: [] }
    restart()
    right.state.open = false
    left.sit()
    await tick(left)
    expect(left.lane.rests(slow)).toBeUndefined()
    expect(left.lane.turnOf(slow)).toBe('later')
    await tick(left, 1.5)
    expect(left.lane.rests(slow)).toBe(false)
  })
})

it('sagt dem Ticket-Autopiloten nur Bescheid, wenn eine Antwort anders ist', async () => {
  const { left, right, tick } = await held()
  left.touch.mockClear()
  await tick(left)
  await tick(left)
  expect(left.touch).not.toHaveBeenCalled()
  right.state.features.set(folder('eilig'), false)
  await tick(left)
  expect(left.touch).toHaveBeenCalledTimes(1)
})

it('gleicht sofort ab, wenn der Ticket-Autopilot Neues meldet', async () => {
  const { left, right, status, world } = await held()
  right.state.tickets = { runs: [ticketRun('eilig', '01', 'human', world.now)], ready: [] }
  right.lane.changed()
  await new Promise((done) => setTimeout(done, 5))
  expect(status('alt')).toBe('running')
  expect(left.lane.rests(slow)).toBe(false)
})

it('zeigt der Ansicht Fastlane und Angehaltenes der Ticket-Autopiloten', async () => {
  const { overview, left, right, tick, world } = await held()
  left.state.tickets = {
    runs: [ticketRun('langsam', '01', 'halted', world.now)],
    ready: [{ ...ticketAt('langsam', '02'), since: 1 }]
  }
  await tick(left)
  expect(right.state.tickets.runs).toHaveLength(1)
  const { lane, works, haltedTickets } = overview()
  expect(lane).toMatchObject({ feature: folder('eilig'), environment: '/projects/rechts' })
  expect(works).toMatchObject([
    { state: 'halted', pull: 1, environment: '/projects/links' },
    { state: 'running', ...ticketAt('eilig', '01'), environment: '/projects/rechts' }
  ])
  expect(haltedTickets).toEqual([{ ...ticketAt('langsam', '01'), environment: '/projects/links' }])
})
