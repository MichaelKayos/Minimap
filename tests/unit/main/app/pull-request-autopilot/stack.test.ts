/** Der Stapel des Rechners (workflows/86) vom Lesen auf GitHub bis zum Lauf: Reihenfolge, Grenze, vorhandene, Tagesgrenze. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeGitHubClaims } from '@tests/fakes/github-claims'
import { labels, pull } from '@tests/fakes/watched-pulls'
import { only } from './chain-harness'
import { machine, setUp } from './harness'

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }))
afterEach(() => void vi.useRealTimers())

type App = Awaited<ReturnType<typeof setUp>>
const ready = (number: number, ...more: string[]) => pull(number, { labels: labels('ready-for-dev', ...more) })
/** Die Pull Requests der Läufe, der erste Lauf zuerst. */
const started = ({ runs }: Pick<App, 'runs'>) =>
  runs()
    .map((run) => run.pull?.number)
    .toReversed()
const two = () => [...only('implement'), ...only('implement').map((one) => ({ ...one, id: 'zwei' }))]

describe('Reihenfolge', () => {
  it('beginnt mit der Fastlane, dann nach Priorität, auch wenn alle mit demselben Lesen kamen', async () => {
    const context = await setUp({ parallel: 3 })
    await context.read(ready(2), ready(3, 'P2'), ready(4, 'fastlane'), ready(5, 'priority:p0'))
    await context.tick()
    expect(started(context)).toEqual(['4', '5', '3'])
  })

  it('nimmt die Labels von jetzt, nicht die beim Ereignis', async () => {
    const context = await setUp()
    await context.read(ready(2), ready(3), ready(4))
    await context.read(ready(2), ready(3), ready(4, 'fastlane'))
    await context.cancel()
    await context.tick()
    await context.tick()
    expect(started(context)).toEqual(['2', '4'])
  })

  it('verwirft einen wartenden Pull Request, dem jemand das Label des Auslösers wieder nimmt', async () => {
    const context = await setUp()
    await context.read(ready(2), ready(3))
    expect(context.row()).toMatchObject({ queued: 1 })
    await context.read(ready(2), pull(3, { labels: labels('Ready-For-Dev') }))
    await context.tick()
    expect(context.row()).toMatchObject({ queued: 1 })
    context.watched.mockResolvedValueOnce({ reason: 'offline' })
    await context.read(ready(2), pull(3))
    await context.tick()
    expect(context.row()).toMatchObject({ queued: 1 })
    await context.read(ready(2), pull(3))
    await context.tick()
    expect(context.row()?.queued ?? 0).toBe(0)
    await context.cancel()
    await context.tick()
    expect(started(context)).toEqual(['2'])
  })

  it('gilt über alle Autopiloten der Umgebung', async () => {
    const context = await setUp({ definitions: two(), settings: { pullRequestsAtOnce: 1 } })
    await context.read(ready(2), ready(3, 'P1'))
    await context.tick()
    expect(started(context)).toEqual(['3'])
    expect(context.github.holder(2)).toBeUndefined()
  })
})

describe('Pull Requests zugleich', () => {
  it('beansprucht nicht mehr als erlaubt, sagt es in der Zeile und nimmt den nächsten, wenn einer fertig ist', async () => {
    const context = await setUp({ parallel: 5, settings: { pullRequestsAtOnce: 1 } })
    const { read, tick, row, github } = context
    await read(ready(2), ready(3))
    await tick()
    expect(started(context)).toEqual(['2'])
    expect(github.holder(3)).toBeUndefined()
    expect(row()).toMatchObject({ status: 'active', queued: 1, claim: { pull: 3, reason: 'limit' } })
    const calls = github.calls.length
    await tick()
    expect(github.calls).toHaveLength(calls)
    await read(ready(2, 'done'), ready(3))
    await tick()
    expect(started(context)).toEqual(['2', '3'])
    expect(row()?.claim).toBeUndefined()
  })

  it('lässt die Fastlane über die Grenze', async () => {
    const context = await setUp({ parallel: 5, settings: { pullRequestsAtOnce: 1 } })
    await context.read(ready(2), ready(3))
    await context.read(ready(2), ready(3), ready(4, 'fastlane'))
    await context.tick()
    expect(started(context)).toEqual(['2', '4'])
  })

  it('setzt nicht aus, wenn mehr als hundert offene warten', async () => {
    const context = await setUp({ parallel: 5, settings: { pullRequestsAtOnce: 1 } })
    await context.read(...Array.from({ length: 120 }, (_, index) => ready(index + 2)))
    expect(context.row()).toMatchObject({ status: 'active', queued: 119 })
  })
})

describe('Vorhandene aufnehmen', () => {
  const pulls = [ready(2), pull(3), pull(4, { ...ready(4), assignees: ['alex'] }), pull(5, { ...ready(5), fork: true })]

  it('nimmt beim Einschalten nur, was mit allen Prüfungen passt, und jeden genau einmal, auch nach einem Neustart', async () => {
    const context = await setUp({ pulls, existing: true, parallel: 3 })
    const { tick, read, cancel, restart, row, world } = context
    expect(row()).toMatchObject({ existing: true })
    await tick()
    expect(started(context)).toEqual(['2'])
    expect(row()?.existing).toBeUndefined()
    await cancel()
    restart()
    await read(...world.pulls)
    await tick()
    expect(started(context)).toEqual(['2'])
  })

  it('nimmt sie auch nach einem Neustart vor dem ersten Lesen', async () => {
    const known = machine()
    const first = await setUp({ pulls, existing: true, machine: known, offline: true })
    await first.tick()
    expect(first.row()).toMatchObject({ existing: true, queued: 0 })
    first.quit()
    const second = await setUp({ pulls, machine: known, github: first.github })
    await second.tick()
    expect(started(second)).toEqual(['2'])
  })

  it('nimmt ohne den Schalter nichts auf', async () => {
    const context = await setUp({ pulls })
    await context.read(...pulls)
    await context.tick()
    expect(started(context)).toEqual([])
  })

  it('nimmt nach dem Speichern ohne den Schalter nichts noch einmal auf', async () => {
    const context = await setUp({ pulls, existing: true })
    await context.tick()
    await context.cancel()
    vi.setSystemTime(Date.now() + 1000)
    await context.app.monitor.triggers.activate({ ...context.input, existing: false })
    await context.tick()
    expect(started(context)).toEqual(['2'])
  })

  it('lehnt ihn ab, wo der Stand nicht reicht', async () => {
    const context = await setUp({ on: { event: 'pull-requests.merged', where: undefined }, existing: true })
    expect(context.activated).toEqual([{ reason: 'invalidDefinition' }])
  })
})

it('setzt nach so vielen Starts am Tag aus, wie der Autopilot erlaubt', async () => {
  const context = await setUp({ parallel: 5, startsPerDay: 2, github: fakeGitHubClaims() })
  await context.read(ready(2), ready(3), ready(4))
  await context.tick()
  expect(started(context)).toEqual(['2', '3'])
  expect(context.row()).toMatchObject({ status: 'paused', reason: 'loop', startsPerDay: 2 })
})

it('bleibt nach dem Speichern einer neuen Tagesgrenze an und behält, was wartet', async () => {
  const context = await setUp({ settings: { pullRequestsAtOnce: 1 }, parallel: 5 })
  const { triggers } = context.app.monitor
  await context.read(ready(2), ready(3))
  await context.tick()
  expect(await triggers.activate({ ...context.input, startsPerDay: 50 })).toEqual({ ok: true })
  expect(context.row()).toMatchObject({ status: 'active', startsPerDay: 50, queued: 1 })
  // Wer sie nicht nennt, ändert sie nicht.
  expect(await triggers.activate(context.input)).toEqual({ ok: true })
  expect(context.row()).toMatchObject({ status: 'active', startsPerDay: 50, queued: 1 })
  await context.read(ready(2, 'done'), ready(3))
  await context.tick()
  expect(started(context)).toEqual(['2', '3'])
})
