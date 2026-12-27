/** Ansprüche und Fastlane für den Stapel (workflows/90): was jedes Fenster sieht, und der Klick auf „Fastlane“. */
import { describe, expect, it, vi } from 'vitest'
import { pullRequests } from '@src/shared/contract/pull-requests'
import { labels, pull, pullsRead } from '@tests/fakes/watched-pulls'
import { root, settled, setUp } from './plugin-harness'

const home = { machineId: 'id-2', machine: 'Zuhause' }
const office = { machineId: 'id-1', machine: 'Büro' }

async function opened() {
  const all = setUp()
  const { github, world, contributions, activate, route, page, other } = all
  github.claim(1, office)
  github.claim(2, home)
  github.claim(3, home)
  world.reply = pullsRead([pull(1, { labels: labels('fastlane') }), pull(2), pull(4, { labels: labels('done') })])
  const claims = (from = page) => route.call(pullRequests.claims, undefined, from)
  expect(await claims()).toEqual([])
  expect(await claims(other)).toEqual([])
  contributions.environmentOpened(root)
  activate()
  await vi.waitFor(async () => expect((await claims())[0]?.claims).toHaveLength(2))
  await settled()
  return { ...all, claims }
}

describe('Ansprüche für den Stapel', () => {
  it('nennt eigene und fremde auf offene Pull Requests, je Fenster mit dem Ordner', async () => {
    const { claims, other } = await opened()
    const [stand] = await claims()
    expect(stand).toMatchObject({ folder: 'demo', own: true, repository: 'org/demo', fastlane: ['org/demo#1'] })
    expect(stand?.claims.map(({ key, machine, own }) => [key, machine, own])).toEqual([
      ['org/demo#1', 'Büro', true],
      ['org/demo#2', 'Zuhause', false]
    ])
    expect((await claims(other))[0]).toMatchObject({ folder: 'demo', own: false })
  })

  it('meldet jedem Fenster, das ihn kennt, einen freigegebenen Anspruch', async () => {
    const { claims, route, page, other } = await opened()
    const [stand] = await claims()
    await claims(other)
    const foreign = stand?.claims.find(({ own }) => !own)
    if (!foreign) throw new Error('Anspruch fehlt')
    page.send.mockClear()
    other.send.mockClear()
    const target = { repository: 'org/demo', number: 2, tag: foreign.tag }
    expect(await route.call(pullRequests.releaseClaim, target, page)).toEqual({ value: null })
    for (const one of [page, other]) {
      const sent = one.send.mock.calls.filter(([channel]) => channel === pullRequests.claimsChanged.channel)
      expect(sent).toHaveLength(1)
      expect(sent[0]?.[1]).toMatchObject([{ claims: [{ number: 1 }] }])
    }
  })
})

describe('Fastlane im Stapel', () => {
  it('wirkt auf GitHub ohne Datensatz im Projekt und liest danach neu', async () => {
    const { route, page, fastlane, watched, world, claims } = await opened()
    fastlane.mockImplementation(async () => {
      world.reply = pullsRead([pull(1), pull(2, { labels: labels('fastlane') })])
      return { value: true }
    })
    const before = watched.mock.calls.length
    const target = { repository: 'org/demo', number: 2, on: true }
    expect(await route.call(pullRequests.setFastlane, target, page)).toEqual({ value: null })
    expect(fastlane).toHaveBeenCalledWith(
      root,
      { github: expect.objectContaining({ number: 2 }) },
      { on: true, looks: {} }
    )
    expect(watched).toHaveBeenCalledTimes(before + 1)
    expect((await claims())[0]?.fastlane).toEqual(['org/demo#2'])
  })

  it('nennt den Grund und liest nicht neu, wenn GitHub ablehnt', async () => {
    const { route, page, fastlane, watched } = await opened()
    fastlane.mockResolvedValue({ reason: 'forbidden' })
    const before = watched.mock.calls.length
    const target = { repository: 'org/demo', number: 2, on: true }
    expect(await route.call(pullRequests.setFastlane, target, page)).toEqual({ reason: 'forbidden' })
    expect(watched).toHaveBeenCalledTimes(before)
  })
})
