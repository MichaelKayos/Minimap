/** „Pull Requests zugleich“ (workflows/86): Ein Rechner beansprucht höchstens so viele, über alle seine Umgebungen. */
import { describe, expect, it } from 'vitest'
import type { WatchedPull } from '@src/main/ports/pull-request-watch'
import { createPullRequestClaims } from '@src/main/pull-requests/claims'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { stackRank } from '@src/shared/workflows/autopilots/stack'
import { fakeGitHubClaims } from '@tests/fakes/github-claims'
import { labels, pull } from '@tests/fakes/watched-pulls'

const [one, two] = [absolutePath('/projects/eins'), absolutePath('/projects/zwei')]
const rank = (since = 0, ...names: string[]) => stackRank(names, since)

/** Ein Rechner mit zwei Umgebungen; ohne `shared` an zwei Repositorys. */
async function rechner({ limit = 1, shared = false } = {}) {
  const [first, second] = [fakeGitHubClaims(), fakeGitHubClaims()]
  const remotes = { [one]: first.remote(), [two]: { ...second.remote(), repository: 'org/andere' } }
  if (shared) remotes[two] = first.remote()
  const all = [pull(1), pull(2), pull(3), pull(4)]
  const world = {
    now: 0,
    limit,
    pulls: new Map<AbsolutePath, readonly WatchedPull[] | undefined>([
      [one, all],
      [two, all]
    ])
  }
  const { port, refresh } = createPullRequestClaims({
    remote: async (root) => ({ value: remotes[root]! }),
    machine: () => ({ machineId: 'id-1', label: 'Büro' }),
    readings: () => [...world.pulls].map(([root, pulls]) => [root, pulls, 0] as const),
    limit: () => world.limit,
    now: () => world.now
  })
  await refresh(one)
  await refresh(two)
  return { port, refresh, world, first, second }
}

describe('Die Grenze', () => {
  it('hält auch, wenn zwei Umgebungen im selben Augenblick beginnen', async () => {
    const { port } = await rechner()
    const taken = await Promise.all([port.take(one, 1, rank()), port.take(two, 1, rank())])
    expect(taken.filter(Boolean)).toHaveLength(1)
    expect(port.place(one, 2, rank())).toBe('full')
  })

  it('zählt einen Pull Request in zwei Umgebungen am selben Repository einmal', async () => {
    const { port } = await rechner({ limit: 2, shared: true })
    expect(await port.take(one, 1, rank())).toBe(true)
    // Der Anspruch gilt in der anderen Umgebung ohne neues Lesen und belegt dort keinen zweiten Platz.
    expect(port.latest(two)?.claims).toMatchObject([{ number: 1, own: true }])
    expect(await port.take(two, 2, rank())).toBe(true)
    expect(port.place(one, 3, rank())).toBe('full')
  })

  it('lässt einen schon beanspruchten weiter zu und die Fastlane darüber hinaus', async () => {
    const { port } = await rechner()
    await port.take(one, 1, rank())
    expect(await port.take(one, 1, rank())).toBe(true)
    expect(await port.take(one, 2, rank())).toBe(false)
    expect(await port.take(one, 3, rank(0, 'Fastlane'))).toBe(true)
  })

  it('gibt den Platz zurück, wenn GitHub den Anspruch nicht annimmt', async () => {
    const { port, first } = await rechner()
    first.world.fails = ({ method }) => (method === 'POST' ? 'unavailable' : undefined)
    expect(await port.take(one, 1, rank())).toBe(false)
    first.claim(2, { machineId: 'id-2', machine: 'Zuhause' })
    expect(await port.take(one, 2, rank())).toBe(false)
    expect(await port.take(two, 1, rank())).toBe(true)
  })

  it('zählt keinen geschlossenen und keinen abgenommenen, und braucht für sie keinen Platz', async () => {
    const { port, world } = await rechner()
    await port.take(one, 1, rank())
    for (const changes of [{ open: false }, { labels: labels('Done') }]) {
      world.pulls.set(one, [pull(1, changes), pull(2), pull(4, changes)])
      expect(port.place(one, 2, rank())).toBe('free')
    }
    await port.take(two, 1, rank())
    expect(port.place(one, 4, rank())).toBe('free')
    expect(port.place(one, 2, rank())).toBe('full')
  })

  it('zählt nur Umgebungen, in denen noch etwas zuhört, und nimmt nichts, bevor alle gelesen sind', async () => {
    const { port, world } = await rechner()
    await port.take(one, 1, rank())
    world.pulls.set(one, undefined)
    expect(port.place(two, 2, rank())).toBe('unread')
    expect(port.place(one, 1, rank())).toBe('free')
    world.pulls.delete(one)
    expect(port.place(two, 2, rank())).toBe('free')
  })

  it('vergisst keinen Anspruch, der während des Lesens entstand', async () => {
    const { port, refresh, first } = await rechner()
    let answered = (): void => undefined
    const taken = new Promise<void>((done) => (answered = done))
    // Die Liste ist angefragt; ihre Antwort kennt den Anspruch nicht, der inzwischen entsteht.
    let lists = 0
    first.world.before = async () => (lists++ ? undefined : taken)
    const reading = refresh(one)
    expect(await port.take(one, 1, rank())).toBe(true)
    first.drop(1)
    answered()
    await reading
    expect(port.place(one, 2, rank())).toBe('full')
  })

  it('gilt mit einer höheren Einstellung sofort', async () => {
    const { port, world } = await rechner()
    await port.take(one, 1, rank())
    expect(port.place(one, 2, rank())).toBe('full')
    world.limit = 2
    expect(port.place(one, 2, rank())).toBe('free')
  })
})

describe('Die Reihenfolge über die Umgebungen', () => {
  it('gibt den freien Platz dem Wichtigeren, auch wenn der andere zuerst fragt', async () => {
    const { port, world } = await rechner()
    await port.take(one, 1, rank())
    expect(port.place(one, 2, rank(1))).toBe('full')
    expect(port.place(two, 3, rank(5, 'P0'))).toBe('full')
    world.pulls.set(one, [pull(1, { open: false }), pull(2)])
    expect(port.place(one, 2, rank(1))).toBe('full')
    expect(port.place(two, 3, rank(5, 'P0'))).toBe('free')
    expect(await port.take(two, 3, rank(5, 'P0'))).toBe(true)
    expect(port.place(one, 2, rank(1))).toBe('full')
  })

  it('wartet nicht auf einen, der nicht mehr fragt', async () => {
    const { port, world } = await rechner()
    await port.take(one, 1, rank())
    port.place(two, 3, rank(5, 'P0'))
    world.pulls.set(one, [pull(1, { open: false }), pull(2)])
    expect(port.place(one, 2, rank())).toBe('full')
    world.now += 60_000
    expect(port.place(one, 2, rank())).toBe('free')
  })
})
