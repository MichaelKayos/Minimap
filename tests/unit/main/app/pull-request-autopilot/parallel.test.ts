/** „Gleichzeitig“ (workflows/74): Es zählt, was arbeitet, nicht, was auf einen Menschen wartet. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { pull } from '@tests/fakes/watched-pulls'
import { chain, only } from './chain-harness'

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }))
afterEach(() => void vi.useRealTimers())

const ready = (number: number) => pull(number, { draft: false, checks: 'passed' })

/** Ein Review an Pull Request 2, das nach einem Befund jemanden braucht. */
async function found() {
  const context = await chain({ definitions: only('review'), pulls: [pull(2), pull(3), pull(4)] })
  const { read, sent, rests, needsYou } = context
  await read(ready(2), pull(3), pull(4))
  await sent('review', 1)
  await rests(pull(2, { checks: 'passed' }), pull(3), pull(4))
  await vi.waitFor(() => expect(needsYou('review')).toBe(true))
  return context
}

it('prüft den nächsten Pull Request, obwohl ein Befund auf dich wartet, und immer nur einen zugleich', async () => {
  const { read, tick, sent, runs, row } = await found()
  await read(pull(2, { checks: 'passed' }), ready(3), ready(4))
  await sent('review', 2)
  await tick()
  expect(runs().map((run) => run.pull?.number)).toEqual(['3', '2'])
  expect(row()).toMatchObject({ status: 'active', queued: 1 })
})

it('startet am selben Pull Request kein zweites schreibendes Review daneben', async () => {
  const { read, tick, runs, row } = await found()
  await read(ready(2), pull(3), pull(4))
  await tick()
  expect(runs()).toHaveLength(1)
  expect(row()).toMatchObject({ queued: 1 })
})

it('zählt den Lauf wieder, wenn seine Session weiterarbeitet', async () => {
  const { world, read, tick, runs } = await found()
  world.session = 'working'
  await read(pull(2, { checks: 'passed' }), ready(3), pull(4))
  await tick()
  expect(runs()).toHaveLength(1)
  world.session = 'resting'
  await vi.waitFor(async () => {
    await tick()
    expect(runs()).toHaveLength(2)
  })
})

it('zählt den Lauf, solange der Stand der Sessions nicht lesbar ist, und erst danach nicht mehr', async () => {
  const { world, read, tick, runs, sent } = await found()
  world.session = 'working'
  world.blind = true
  vi.setSystemTime(Date.now() + 60 * 60_000)
  await read(pull(2, { checks: 'passed' }), ready(3), pull(4))
  await tick()
  expect(runs()).toHaveLength(1)
  world.blind = false
  await tick()
  expect(runs()).toHaveLength(1)
  world.session = 'resting'
  await sent('review', 2)
})

it('zählt einen Lauf nicht, dessen Session nicht mehr in der Liste steht', async () => {
  const { sessions, read, sent } = await found()
  sessions.forget()
  vi.setSystemTime(Date.now() + 60 * 60_000)
  await read(pull(2, { checks: 'passed' }), ready(3), pull(4))
  await sent('review', 2)
})
