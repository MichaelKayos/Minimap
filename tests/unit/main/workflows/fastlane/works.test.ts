/** Der Stapel für die Ansicht (workflows/90): jede Arbeit mit Zustand und Reihenfolge, und wofür Angehaltenes ruht. */
import { expect, it } from 'vitest'
import { labels, pull } from '@tests/fakes/watched-pulls'
import { rechner, ticketAt, ticketRun } from './fastlane-harness'

const lane = (number: number) => pull(number, { labels: labels('fastlane') })
const brief = (works: ReturnType<ReturnType<typeof rechner>['overview']>['works']) =>
  works.map(({ pull: number, feature, state, fastlane }) => [number ?? feature, state, fastlane])

/** `links` arbeitet an PR 1, `rechts` an der Fastlane PR 2; bei `links` wartet PR 4. */
async function world() {
  const all = rechner()
  const [left, right] = [all.place('links'), all.place('rechts')]
  left.state.pulls = [pull(1), pull(4)]
  right.state.pulls = [lane(2)]
  const slow = left.autopilot('umsetzen')
  slow.run('alt', 1)
  slow.row.deferred = [slow.item(4)] as typeof slow.row.deferred
  right.autopilot('umsetzen').run('eilig', 2)
  await all.tick(left)
  await all.tick(left)
  return { ...all, left, right, slow }
}

it('nennt Angehaltenes, Laufendes und Wartendes und die Fastlane, auf die es wartet', async () => {
  const { overview } = await world()
  const { works, lane: held } = overview()
  expect(brief(works)).toEqual([
    [1, 'halted', false],
    [2, 'running', true],
    [4, 'waiting', false]
  ])
  expect(held).toEqual({ key: 'org/rechts#2', environment: '/projects/rechts', pull: 2 })
})

it('nennt einen Lauf der Fastlane, der auf einen Menschen wartet', async () => {
  const { overview, right, tick } = await world()
  right.state.resting.add('eilig')
  await tick(right)
  expect(brief(overview().works)).toContainEqual([2, 'needs-you', true])
  expect(overview().lane).toBeUndefined()
})

it('nennt den Schritt, der auf einen Menschen wartet, sonst keinen', async () => {
  const { overview, right, step, tick } = await world()
  step('eilig', 'waiting', undefined, [{ nodeId: 'pruefen' }])
  await tick(right)
  const found = (number: number) => overview().works.find((one) => one.pull === number)
  expect(found(2)).toMatchObject({ state: 'needs-you', step: 'Befund bestätigen' })
  expect(found(1)).not.toHaveProperty('step')
})

it('nennt einen Schritt nicht, der wie der Autopilot heißt', async () => {
  const { overview, right, step, tick } = await world()
  step('eilig', 'waiting', undefined, [{ nodeId: 'job' }])
  await tick(right)
  const found = overview().works.find((one) => one.pull === 2)
  expect(found).toMatchObject({ state: 'needs-you' })
  expect(found).not.toHaveProperty('step')
})

it('nennt je Pull Request nur den letzten beendeten Lauf, mit seinem Ende', async () => {
  const { overview, left, slow, step, tick, world: clock } = await world()
  for (const [runId, status] of [
    ['erster', 'cancelled'],
    ['zweiter', 'completed']
  ] as const) {
    clock.now += 1000
    slow.run(runId, 9)
    step(runId, status)
  }
  await tick(left)
  const ended = overview().works.filter(({ pull: number }) => number === 9)
  expect(ended).toMatchObject([{ state: 'finished', at: clock.now }])
})

it('nennt ein Feature nur als Fastlane, auch wenn nur sein Ticket hält', async () => {
  const all = rechner()
  const [left, right] = [all.place('links'), all.place('rechts')]
  left.state.pulls = [pull(1)]
  left.autopilot('umsetzen').run('alt', 1)
  right.state.features.set('.scratch/eilig', true)
  right.state.tickets = {
    runs: [ticketRun('eilig', '01', 'working', all.world.now), ticketRun('ruhig', '01', 'working', all.world.now)],
    ready: [{ ...ticketAt('eilig', '02'), since: 1 }]
  }
  await all.tick(left)
  await all.tick(left)
  const { works, lane: held } = all.overview()
  expect(held).toMatchObject({ environment: '/projects/rechts', feature: '.scratch/eilig' })
  expect(brief(works)).toEqual([
    [1, 'halted', false],
    ['.scratch/eilig', 'running', true],
    ['.scratch/eilig', 'waiting', true]
  ])
})

it('zählt eine nach `done` neu gesetzte Fastlane, bis `done` neu gesetzt ist', async () => {
  const { overview, status, left, right, tick } = await world()
  const both = (done: number, fastlane: number) =>
    pull(2, {
      labels: labels('fastlane', 'done'),
      labeledAt: new Map([
        ['done', done],
        ['fastlane', fastlane]
      ])
    })
  right.state.pulls = [both(1, 2)]
  await tick(left)
  expect(status('alt')).toBe('paused')
  expect(overview().lane).toMatchObject({ pull: 2 })
  right.state.pulls = [both(3, 2)]
  await tick(left)
  await tick(left)
  expect(status('alt')).toBe('running')
})

it('nennt die Fastlane auch, solange an ihr nur etwas wartet', async () => {
  const { overview, right, step, tick } = await world()
  step('eilig', 'completed')
  const next = right.autopilot('review')
  next.row.deferred = [next.item(2)] as typeof next.row.deferred
  await tick(right)
  expect(overview().lane).toMatchObject({ pull: 2 })
  expect(brief(overview().works)[0]).toEqual([1, 'halted', false])
})
