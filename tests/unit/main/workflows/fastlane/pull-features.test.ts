/**
 * Ein Pull Request, dessen Datensatz Tickets eines Features mit Fastlane nennt, zählt als Arbeit dieser Fastlane
 * (workflows/88, Entscheidung 16), auch ohne das Label am Pull Request.
 */
import { expect, it } from 'vitest'
import { createStack } from '@src/main/workflows/triggers/stack'
import { absolutePath } from '@src/shared/brands'
import { labels, pull } from '@tests/fakes/watched-pulls'
import { MINUTE, rechner } from './fastlane-harness'

const FAST = '.scratch/eilig'

/** `links` arbeitet an PR 1; bei `rechts` nennt PR 2 Tickets zweier Features, eines davon ist Fastlane. */
async function world() {
  const all = rechner()
  const [left, right] = [all.place('links'), all.place('rechts')]
  left.state.pulls = [pull(1)]
  right.state.pulls = [pull(2), pull(3)]
  right.state.records.set(2, ['.scratch/ruhig', FAST])
  right.state.features.set(FAST, true).set('.scratch/ruhig', false)
  left.autopilot('umsetzen').run('alt', 1)
  const implement = right.autopilot('umsetzen')
  return { ...all, left, right, implement }
}
async function halted() {
  const all = await world()
  all.implement.run('eilig', 2)
  await all.tick(all.left)
  await all.tick(all.left)
  expect(all.status('alt')).toBe('paused')
  return all
}

it('hält die übrige Arbeit an und zeigt das Feature als Fastlane, an der der Pull Request arbeitet', async () => {
  const { status, overview } = await halted()
  expect(status('eilig')).toBe('running')
  const { lane, works } = overview()
  expect(lane).toMatchObject({ environment: '/projects/rechts', feature: FAST })
  expect(works).toMatchObject([
    { pull: 1, state: 'halted', fastlane: false },
    { pull: 2, state: 'running', fastlane: false },
    { feature: FAST, state: 'running', fastlane: true }
  ])
})

it('hält zwischen „Umsetzen“ und „Review“ weiter, und dort startet nur etwas an der Fastlane', async () => {
  const { step, tick, left, right, status, implement } = await halted()
  right.state.pulls = [pull(2, { checks: 'running' }), pull(3)]
  step('eilig', 'completed')
  await tick(left, 5)
  expect(status('alt')).toBe('paused')
  const { row, item } = right.autopilot('review')
  expect(right.seat.turnOf(row, item(2))).toBe('first')
  expect(right.seat.turnOf(row, item(3))).toBe('later')
  expect(right.seat.turnOf(implement.row, item(3))).toBe('later')
})

it.each([
  [
    'das Feature abgenommen ist',
    (state: { features: Map<string, boolean | undefined> }) => state.features.set(FAST, false)
  ],
  [
    'der Pull Request `done` trägt',
    (state: { pulls: ReturnType<typeof pull>[] }) => (state.pulls = [pull(2, { labels: labels('done') })])
  ]
])('gibt die übrige Arbeit frei, sobald %s', async (_, end) => {
  const { tick, left, right, status } = await halted()
  end(right.state)
  await tick(left)
  await tick(left)
  expect(status('alt')).toBe('running')
})

it('gibt frei, wenn das Feature erst nach dem Ende des Laufs abgenommen wird', async () => {
  const { step, tick, left, right, status } = await halted()
  right.state.pulls = [pull(2, { checks: 'running' })]
  step('eilig', 'completed')
  await tick(left)
  expect(status('alt')).toBe('paused')
  right.state.features.set(FAST, false)
  await tick(left)
  await tick(left)
  expect(status('alt')).toBe('running')
})

it('stellt ein wartendes Vorkommnis dieses Pull Requests im Stapel nach vorn', async () => {
  const { tick, left, right, implement, overview } = await world()
  const { row, item } = implement
  row.deferred = [item(3), { ...item(2), at: 1001 * MINUTE }] as typeof row.deferred
  await tick(left)
  const environment = absolutePath(row.environment)
  const stack = createStack({ environment, facts: undefined, lane: right.seat })
  expect(stack.ordered([row]).map(({ item: { key }, rank }) => [key, rank.fastlane])).toEqual([
    ['2', true],
    ['3', false]
  ])
  expect(stack.rankOf(row, item(2)).fastlane).toBe(true)
  expect(overview().works.filter(({ state }) => state === 'waiting')).toMatchObject([
    { pull: 2 },
    { feature: FAST, fastlane: true },
    { pull: 3 }
  ])
})

it('belegt der Fastlane mit einem Lauf am selben ruhigen Feature keinen Platz', async () => {
  const { tick, right, implement } = await world()
  right.state.records.set(3, ['.scratch/ruhig'])
  implement.run('neben', 3)
  await tick(right)
  expect(right.seat.beside(implement.row, implement.item(2))).toEqual(['alt', 'neben'])
})
