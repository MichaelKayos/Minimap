/** Das regelmäßige Lesen (workflows/71, ADR 0050): Takt, Ruhe ohne Zuhörer, Fehler ohne Verlust, „GitHub abgleichen“. */
import { describe, expect, it, vi } from 'vitest'
import { jsonPullRequestWatch } from '@src/main/adapters/app-data/pull-request-watch'
import type { KnownPulls, PullsReply } from '@src/main/ports/pull-request-watch'
import { createPullRequestWatch, PULLS_LONGEST } from '@src/main/pull-requests/watch'
import type { PullChange } from '@src/main/pull-requests/watch-compare'
import { absolutePath } from '@src/shared/brands'
import { PR_WATCH_REASONS, type PrWatchState } from '@src/shared/pull-request-watch'
import { memoryAppData } from '@tests/fakes/app-data'
import { labels, pull, pullsRead, repository } from '@tests/fakes/watched-pulls'

const root = absolutePath('/projects/demo')
const MINUTE = 60_000
const INTERVAL = 5 * MINUTE

function setUp(memory = memoryAppData()) {
  const timers: { ms: number; run: () => void }[] = []
  const world: { reply: PullsReply; needed: boolean | undefined; time: number; interval: number } = {
    reply: pullsRead([pull(1)]),
    needed: true,
    time: 100,
    interval: INTERVAL
  }
  const read = vi.fn(async (_root: string, _known?: KnownPulls) => world.reply)
  const changes: PullChange[] = []
  const states: PrWatchState[] = []
  const tidy = vi.fn(async (_root: string, _wanted: () => boolean) => undefined)
  const store = jsonPullRequestWatch(memory.appData)
  const watch = createPullRequestWatch({
    read,
    interval: () => world.interval,
    store,
    needed: () => world.needed,
    tidy,
    publish: (_root, change) => void changes.push(change),
    changed: (_root, state) => void states.push(state),
    later(ms, run) {
      const timer = { ms, run }
      timers.push(timer)
      return () => {
        const index = timers.indexOf(timer)
        if (index >= 0) timers.splice(index, 1)
      }
    },
    now: () => world.time
  })
  const settled = () => new Promise<void>((done) => setImmediate(done))
  /** Der Takt läuft ab. */
  async function tick() {
    const [timer] = timers.splice(0)
    if (!timer) throw new Error('kein Takt')
    timer.run()
    await settled()
  }
  return {
    memory,
    world,
    read,
    changes,
    states,
    tidy,
    store,
    watch,
    timers,
    tick,
    settled,
    kinds: () => changes.map((c) => c.kind)
  }
}

describe('Regelmäßiges Lesen der Pull Requests', () => {
  it('fragt GitHub nicht, solange nichts auf Pull Requests hört, auch nicht über „GitHub abgleichen“', async () => {
    const { watch, world, read, timers, settled } = setUp()
    world.needed = false
    watch.open(root)
    await settled()
    expect(await watch.readNow(root)).toEqual({ on: false, at: null })
    expect(read).not.toHaveBeenCalled()
    expect(timers).toEqual([])
  })

  it('liest nach dem Einschalten und im Takt, und meldet jede Änderung genau einmal', async () => {
    const { watch, world, read, timers, tick, settled, kinds } = setUp()
    world.needed = false
    watch.open(root)
    world.needed = true
    watch.wake(root)
    watch.wake(root)
    await settled()
    expect(read).toHaveBeenCalledTimes(1)
    expect(kinds()).toEqual([])
    expect(timers.map(({ ms }) => ms)).toEqual([INTERVAL])
    world.reply = pullsRead([pull(1, { labels: labels('ready-for-dev') })])
    await tick()
    await tick()
    expect(kinds()).toEqual(['label-added'])
    expect(read).toHaveBeenLastCalledWith(root, { repository, highest: 1, open: [1] })
  })

  it('räumt höchstens einmal am Tag auf, auch über einen Neustart, und nur nach einem gelungenen Lesen', async () => {
    const day = 24 * 60 * 60_000
    const first = setUp()
    first.world.time = 2 * day
    first.world.reply = { reason: 'offline' }
    const opened = first.watch.open(root)
    await first.settled()
    expect(first.tidy).not.toHaveBeenCalled()
    first.world.reply = pullsRead([pull(1)])
    await first.tick()
    await first.tick()
    expect(first.tidy).toHaveBeenCalledTimes(1)
    const [, wanted] = first.tidy.mock.calls[0] ?? []
    expect(wanted?.()).toBe(true)
    opened.dispose()
    expect(wanted?.()).toBe(false)
    const second = setUp(first.memory)
    second.world.time = 3 * day - 1
    second.watch.open(root)
    await second.settled()
    expect(second.tidy).not.toHaveBeenCalled()
    second.world.time = 3 * day
    await second.tick()
    expect(second.tidy).toHaveBeenCalledTimes(1)
  })

  it('gibt das letzte Lesen für Bedingungen heraus, auch das gescheiterte, und vergisst es ohne Zuhörer', async () => {
    const { watch, world, settled } = setUp()
    expect(await watch.facts.read(root)).toBe(false)
    watch.open(root)
    await settled()
    expect(watch.facts.latest(root)).toEqual({
      at: 100,
      until: 100 + 2 * INTERVAL,
      login: 'kim',
      pulls: [pull(1)]
    })
    world.time = 200
    world.reply = { reason: 'offline' }
    expect(await watch.facts.read(root)).toBe(true)
    expect(watch.facts.latest(root)).toEqual({ at: 200, reason: 'offline' })
    world.needed = false
    watch.wake(root)
    expect(watch.facts.latest(root)).toBeUndefined()
  })

  it('meldet nach einem Neustart, was geschah, während die App zu war', async () => {
    const first = setUp()
    const opened = first.watch.open(root)
    await first.settled()
    opened.dispose()
    expect(first.timers).toEqual([])
    const second = setUp(first.memory)
    second.world.reply = pullsRead([pull(1, { draft: false }), pull(2)])
    second.watch.open(root)
    await second.settled()
    expect(second.kinds()).toEqual(['ready-for-review', 'opened'])
  })

  it.each(PR_WATCH_REASONS)('nennt den Grund %s, wartet länger und verliert nichts', async (reason) => {
    const { watch, world, timers, tick, settled, kinds } = setUp()
    watch.open(root)
    await settled()
    world.reply = { reason }
    await tick()
    expect(watch.state(root)).toEqual({ on: true, at: 100, reason })
    const pauses = [timers[0]?.ms]
    for (let count = 0; count < 4; count++) {
      await tick()
      pauses.push(timers[0]?.ms)
    }
    expect(pauses).toEqual([INTERVAL, 2 * INTERVAL, 4 * INTERVAL, PULLS_LONGEST, PULLS_LONGEST])
    world.reply = pullsRead([pull(1, { open: false, merged: true })])
    world.time = 200
    expect(await watch.readNow(root)).toEqual({ on: true, at: 200 })
    expect(kinds()).toEqual(['merged'])
    expect(timers.map(({ ms }) => ms)).toEqual([INTERVAL])
  })

  it('nimmt einen neuen Abstand sofort und rechnet an, was schon verstrichen ist (workflows/86)', async () => {
    const { watch, world, timers, tick, settled } = setUp()
    watch.retime()
    watch.open(root)
    await settled()
    world.time += 2 * MINUTE
    world.interval = 60 * MINUTE
    watch.retime()
    expect(timers.map(({ ms }) => ms)).toEqual([58 * MINUTE])
    expect(watch.facts.latest(root)).toMatchObject({ until: 100 + 120 * MINUTE })
    world.interval = MINUTE
    watch.retime()
    expect(timers.map(({ ms }) => ms)).toEqual([0])
    // Kurz gelesen gilt der Stand trotzdem so lange wie bisher.
    expect(watch.facts.latest(root)).toMatchObject({ until: 100 + 10 * MINUTE })
    await tick()
    expect(timers.map(({ ms }) => ms)).toEqual([MINUTE])
  })

  it('wartet nach Fehlern nie kürzer als der Abstand', async () => {
    const { watch, world, timers, tick, settled } = setUp()
    world.interval = 45 * MINUTE
    world.reply = { reason: 'offline' }
    watch.open(root)
    await settled()
    await tick()
    await tick()
    expect(timers.map(({ ms }) => ms)).toEqual([45 * MINUTE])
  })

  it('nennt jede Umgebung mit Takt und behält die Pull Requests über ein gescheitertes Lesen', async () => {
    const { watch, world, tick, settled } = setUp()
    const opened = watch.open(root)
    expect(watch.readings()).toEqual([[root, undefined, 100]])
    await settled()
    world.reply = { reason: 'offline' }
    await tick()
    expect(watch.readings()).toEqual([[root, [pull(1)], 100]])
    opened.dispose()
    expect(watch.readings()).toEqual([])
  })

  it('nennt, seit wann ohne Unterbrechung etwas zuhört, und nach einer Pause von vorn', async () => {
    const { watch, world, tick, settled } = setUp()
    const since = () => watch.readings().map(([, , at]) => at)
    world.reply = { reason: 'offline' }
    const opened = watch.open(root)
    await settled()
    world.time = 200
    await tick()
    watch.wake(root)
    await settled()
    expect(since()).toEqual([100])
    world.needed = false
    watch.wake(root)
    expect(since()).toEqual([])
    world.needed = true
    watch.wake(root)
    await settled()
    expect(since()).toEqual([200])
    opened.dispose()
    world.time = 300
    watch.open(root)
    expect(since()).toEqual([300])
    await settled()
  })

  it.each([
    ['offline', undefined],
    ['no-repository', []]
  ] as const)('nennt nach einem ersten Lesen mit %s: %j', async (reason, expected) => {
    const { watch, world, settled } = setUp()
    world.reply = { reason }
    watch.open(root)
    await settled()
    expect(watch.readings()).toEqual([[root, expected, 100]])
  })

  it('sagt jeden neuen Stand einmal: an, gelesen, gescheitert, aus (workflows/76)', async () => {
    const { watch, world, states, tick, settled } = setUp()
    world.needed = false
    watch.open(root)
    await settled()
    expect(states).toEqual([])
    world.needed = true
    watch.wake(root)
    await settled()
    expect(states.splice(0)).toEqual([
      { on: true, at: null },
      { on: true, at: 100 }
    ])
    await tick()
    expect(states).toEqual([])
    world.reply = { reason: 'offline' }
    await tick()
    await tick()
    world.needed = false
    watch.wake(root)
    watch.wake(root)
    expect(states).toEqual([
      { on: true, at: 100, reason: 'offline' },
      { on: false, at: null }
    ])
  })

  it('liest je Umgebung eines nach dem anderen; mehrere Anfragen dazwischen werden eines', async () => {
    const { watch, world, read, kinds } = setUp()
    const waiting: ((reply: PullsReply) => void)[] = []
    read.mockImplementation(() => new Promise((done) => waiting.push(done)))
    watch.open(root)
    const both = [watch.readNow(root), watch.readNow(root)]
    expect(read).toHaveBeenCalledTimes(1)
    waiting[0]?.(world.reply)
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2))
    waiting[1]?.(pullsRead([pull(1, { draft: false })]))
    await Promise.all(both)
    expect(read).toHaveBeenCalledTimes(2)
    expect(kinds()).toEqual(['ready-for-review'])
  })

  it('verwirft ein Lesen, dessen Zuhörer inzwischen fehlt, und beginnt später mit einem neuen Stand', async () => {
    const { watch, world, read, timers, settled, store, kinds } = setUp()
    watch.open(root)
    await settled()
    let answer: (reply: PullsReply) => void = () => {}
    read.mockImplementationOnce(() => new Promise((done) => (answer = done)))
    const reading = watch.readNow(root)
    world.needed = false
    watch.wake(root)
    answer(pullsRead([pull(1, { draft: false })]))
    expect(await reading).toEqual({ on: false, at: null })
    expect(kinds()).toEqual([])
    expect(timers).toEqual([])
    expect(store.read(root)).toEqual({ value: undefined })
    world.needed = true
    world.reply = pullsRead([pull(1, { draft: false }), pull(2)])
    watch.wake(root)
    await settled()
    expect(kinds()).toEqual([])
    expect(watch.state(root)).toEqual({ on: true, at: 100 })
  })

  it('meldet erst, was gespeichert ist: Scheitert das Schreiben, kommt das Ereignis beim nächsten Mal', async () => {
    const { watch, world, memory, tick, settled, kinds } = setUp()
    watch.open(root)
    await settled()
    world.reply = pullsRead([pull(1, { draft: false })])
    vi.mocked(memory.appData.setKey).mockImplementationOnce(() => ({ ok: false, reason: 'io' }))
    await tick()
    expect(kinds()).toEqual([])
    expect(watch.state(root)).toMatchObject({ reason: 'unavailable' })
    await tick()
    expect(kinds()).toEqual(['ready-for-review'])
  })

  it('liest nicht und behält den Stand, wenn sich gerade nicht sagen lässt, ob etwas zuhört', async () => {
    const { watch, world, read, tick, timers, settled } = setUp()
    watch.open(root)
    await settled()
    world.needed = undefined
    await tick()
    expect(read).toHaveBeenCalledTimes(1)
    expect(watch.state(root)).toEqual({ on: true, at: 100 })
    expect(timers).toHaveLength(1)
  })

  it('zwei Fenster derselben Umgebung teilen sich einen Takt, bis das letzte schließt', async () => {
    const { watch, read, timers, settled } = setUp()
    const [one, two] = [watch.open(root), watch.open(root)]
    await settled()
    expect(read).toHaveBeenCalledTimes(1)
    one.dispose()
    one.dispose()
    expect(timers).toHaveLength(1)
    two.dispose()
    expect(timers).toEqual([])
  })
})
