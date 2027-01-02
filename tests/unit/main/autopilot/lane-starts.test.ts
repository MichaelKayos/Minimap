import { sid } from '@tests/fakes/session-id'
/** Wer neben einer Fastlane startet und was der Ticket-Autopilot ihr von sich sagt (workflows/89). */
import { describe, expect, it } from 'vitest'
import { halted, join, MINUTE, runOf } from './halt-world'
import { after, ENV, path, running, settled, started, ticket, world } from './watcher-world'

/** Ein eingeschalteter Autopilot, bei dem noch nichts arbeitet. */
function waiting(numbers: readonly string[], concurrency = 1) {
  const w = world()
  const lane = join(w)
  w.board.tickets = numbers.map((number) => ticket(number))
  const begin = async () => {
    w.configure({ on: true, concurrency })
    w.open()
    await settled()
  }
  return { w, ...lane, begin }
}

describe('Neben einer fremden Fastlane', () => {
  it('startet nichts, und danach geht es weiter', async () => {
    const { w, state, lane, begin } = waiting(['01'])
    state.turns.set(path('01'), 'later')
    await begin()
    expect(w.start).not.toHaveBeenCalled()
    state.turns.clear()
    lane.touch()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
  })

  it('bricht einen vorbereiteten Start ab, ohne ihn als Fehlstart zu zählen', async () => {
    const { w, state, begin } = waiting(['01'])
    await begin()
    state.turns.set(path('01'), 'later')
    const [start] = w.pending
    expect(await start!.settings.selection!.eligible()).toBe(false)
    w.fail('01')
    await settled()
    expect(w.deps.store.memory(ENV)).toMatchObject({ streak: 0, failures: [] })
    expect(runOf(w)).toBeUndefined()
  })
})

describe('Die Tickets der Fastlane', () => {
  it('kommen zuerst, und neben ihnen startet nichts anderes', async () => {
    const { w, state, begin, changed, lane } = waiting(['01', '02', '03'], 3)
    state.turns.set(path('03'), 'first')
    // Sobald daran gearbeitet wird, hält die Fastlane.
    changed.mockImplementation(() => {
      if (lane.read().runs.length) for (const number of ['01', '02']) state.turns.set(path(number), 'later')
    })
    await begin()
    expect(started(w.start)).toEqual([path('03')])
  })

  it('laufen nebeneinander, so viele der Autopilot erlaubt', async () => {
    const { w, state, begin } = waiting(['01', '02', '03', '04'], 2)
    for (const number of ['02', '03', '04']) state.turns.set(path(number), 'first')
    await begin()
    expect(started(w.start)).toEqual([path('02'), path('03')])
  })

  it('starten, auch wenn andere Arbeit alle Plätze belegt', async () => {
    const w = await running(['01', '02'])
    const { state, lane } = join(w)
    state.turns.set(path('02'), 'first')
    lane.touch()
    await settled()
    expect(started(w.start)).toEqual([path('01'), path('02')])
  })

  it('halten nach einem Fehlstart die übrigen Tickets nicht auf', async () => {
    const { w, state, begin } = waiting(['01', '02'])
    state.turns.set(path('02'), 'first')
    await begin()
    w.fail('02')
    await settled()
    expect(started(w.start)).toEqual([path('02'), path('01')])
  })
})

it('hält angehaltenen Tickets ihren Platz frei, wenn die Fastlane fertig ist', async () => {
  const { w, state, sessions } = await halted()
  sessions.wake.mockResolvedValue('later')
  w.board.tickets = [...w.board.tickets, ticket('02')]
  state.rest = false
  await after(w, 0)
  expect(started(w.start)).toEqual([path('01')])
})

describe('Was die Fastlane vom Ticket-Autopiloten sieht', () => {
  it('nennt Arbeitendes und was als Nächstes startet', async () => {
    const w = await running(['01', '02'])
    const { lane } = join(w)
    await after(w, 0)
    expect(lane.read()).toMatchObject({
      runs: [{ ticket: path('01'), standing: 'working' }],
      ready: [{ ticket: path('02') }]
    })
  })

  it('zählt einen Start, der noch unterwegs ist, als Arbeit', async () => {
    const { lane, begin, changed } = waiting(['01'])
    await begin()
    expect(lane.read()).toMatchObject({ runs: [{ ticket: path('01'), standing: 'working' }], ready: [] })
    expect(changed).toHaveBeenCalled()
  })

  it('behält, seit wann ein Ticket wartet', async () => {
    const w = await running(['01', '02'])
    const { lane } = join(w)
    await after(w, 0)
    const [first] = lane.read().ready
    await after(w, 5 * MINUTE)
    expect(lane.read().ready).toEqual([first])
  })

  it.each([
    ['human', { status: 'needs-you' as const }, {}],
    ['left', { status: 'ended' as const, location: 'nowhere' as const }, {}],
    ['completed', {}, { stage: 'verify' }]
  ])('sagt %s', async (standing, session, change) => {
    const w = await running()
    const { lane } = join(w)
    Object.assign(w.sessions[0]!, session)
    w.board.tickets = [{ ...w.board.tickets[0]!, ...change }]
    await after(w, 1)
    expect(lane.read().runs).toMatchObject([{ standing }])
    await after(w, 120 * MINUTE)
    if (standing !== 'human') expect(lane.read().runs).toEqual([])
  })

  it('nennt nichts Startbares, wenn der Autopilot aus ist', async () => {
    const w = await running(['01', '02'])
    const { lane } = join(w)
    w.configure({ on: false })
    await settled()
    expect(lane.read().ready).toEqual([])
  })
})

it.each([1, 2, 3])('behält nach Neustart den Platz des ungeklärten Tickets bei %i Plätzen', async (count) => {
  const { w, state, begin } = waiting(['01', '02', '03'], count)
  w.deps.pendingStarts = () => [{ ticket: path('01'), id: sid('unclear') }]
  for (const ticket of ['01', '02', '03']) state.turns.set(path(ticket), 'first')
  await begin()
  expect(started(w.start)).toEqual([path('02'), path('03')].slice(0, count - 1))
})
