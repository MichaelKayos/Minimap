/**
 * Pull Requests auf dem Handy (remote-control/12): was der Hauptprozess selbst prüft und was über den lokalen Server mit
 * gültigem Zugang geht. Der Anbieter ist nachgestellt; nichts hier fragt GitHub.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { ImplOf } from '@src/shared/capabilities'
import type { PrGlance, PrView } from '@src/shared/pull-request-view'
import { remotePullAnswer, remotePullList } from '@src/shared/remote/pulls'
import { remotePulls } from '@src/main/remote-control/pulls'
import * as v from 'valibot'
import { fakeClock } from '@tests/fakes/clock'
import { fakeRemoteChat } from '@tests/fakes/remote-chat'
import { pairedDevice } from '../adapters/remote-control/paired-device'

type Views = ImplOf<'pull-request-view', 'main'>
const cleanups: (() => unknown)[] = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})

const glance = (id: string, part: Partial<PrGlance> = {}): PrGlance => ({
  id,
  title: id,
  stage: 'design',
  draft: true,
  mine: false,
  review: false,
  blocked: false,
  blockers: [],
  updatedAt: 940_000,
  ...part
})
const view: PrView = {
  description: 'Export',
  author: 'kim',
  assignees: [],
  branch: 'csv',
  base: 'main',
  tickets: { items: [], total: 0 },
  comments: { items: [{ author: 'kim', body: 'Hallo', at: 990_000 }], total: 1 }
}

/** `/shop` und seine Arbeitskopie `/shop-kopie` gehören zum selben Projekt, `/blog` steht für sich. */
function computer() {
  const open = ['/shop', '/shop-kopie', '/blog'].map((path) => ({ name: path.slice(1), path: absolutePath(path) }))
  const state = { on: true, current: true }
  const clock = fakeClock(1_000_000)
  const list = vi.fn<Views['list']>(async ({ root }) => {
    const project = root === '/blog' ? 'blog' : 'shop'
    return { value: { project, items: [glance('github-org-' + project)], syncedAt: 400_000 } }
  })
  const read = vi.fn<Views['read']>(async ({ id }) => ({ value: { glance: glance(id), view } }))
  const pulls = remotePulls({
    source: () => (state.on ? { list, read } : undefined),
    current: () => state.current,
    now: clock.now,
    remote: { openProjects: () => [...open], isOpen: (path) => open.some((project) => project.path === path) }
  })
  return { pulls, open, state, clock, list, read }
}

describe('im Hauptprozess', () => {
  it('nennt die Pull Requests der offenen Projekte einmal, mit Alter statt Zeitpunkt und ohne Pfade', async () => {
    const { pulls } = computer()
    const { rows, projects } = await pulls.list()
    expect(rows.map(({ project, title, quietMs }) => [project, title, quietMs])).toEqual([
      ['shop', 'github-org-shop', 60_000],
      ['blog', 'github-org-blog', 60_000]
    ])
    expect(projects).toEqual([
      { name: 'shop', syncedMs: 600_000 },
      { name: 'blog', syncedMs: 600_000 }
    ])
    expect(JSON.stringify({ rows, projects })).not.toMatch(/"\/|updatedAt/)
  })

  it('liest für die Liste keine Einzelheiten und fragt gleichzeitige Leser nur einmal', async () => {
    const { pulls, list, read } = computer()
    const [first, second] = await Promise.all([pulls.list(), pulls.list()])
    expect(second.rows.map(({ id }) => id)).toEqual(first.rows.map(({ id }) => id))
    expect(list).toHaveBeenCalledTimes(3)
    expect(read).not.toHaveBeenCalled()
  })

  it('nennt ein Projekt, dessen Stand sich nicht lesen ließ, und zeigt die übrigen', async () => {
    const { pulls, list, open, clock } = computer()
    open.splice(1, 1)
    list.mockResolvedValueOnce({ reason: 'busy' })
    expect(await pulls.list()).toMatchObject({
      rows: [{ project: 'blog' }],
      projects: [{ name: 'shop', problem: 'busy' }, { name: 'blog' }]
    })
    list.mockRejectedValue(new Error('kaputt'))
    clock.advance(100_000)
    expect((await pulls.list()).projects).toEqual([
      { name: 'shop', problem: 'unavailable' },
      { name: 'blog', problem: 'unavailable' }
    ])
  })

  it('findet einen geöffneten Pull Request in der Arbeitskopie, die noch offen ist', async () => {
    const { pulls, open, read } = computer()
    const id = (await pulls.list()).rows[0]!.id
    await pulls.read(id)
    open.shift()
    expect(await pulls.read(id)).toMatchObject({ row: { id, project: 'shop-kopie' } })
    expect(read).toHaveBeenLastCalledWith({ root: '/shop-kopie', id: 'github-org-shop' })
    expect(pulls.targetOf(id)).toMatchObject({ root: '/shop-kopie' })
    open.shift()
    expect(await pulls.read(id)).toBeUndefined()
  })

  it('merkt sich Einzelheiten kurz und fragt nach einem Fehlschlag bald neu', async () => {
    const { pulls, read, clock } = computer()
    const id = (await pulls.list()).rows[0]!.id
    const [first] = await Promise.all([pulls.read(id), pulls.read(id)])
    expect(first).toMatchObject({ row: { id, project: 'shop' }, view: { comments: { items: [{ agoMs: 10_000 }] } } })
    expect(read).toHaveBeenCalledExactlyOnceWith({ root: '/shop', id: 'github-org-shop' })
    clock.advance(20_000)
    await pulls.read(id)
    expect(read).toHaveBeenCalledTimes(1)
    clock.advance(11_000)
    read.mockResolvedValueOnce({ value: { glance: glance('x'), view: { ...view, problem: 'offline' } } })
    expect(await pulls.read(id)).toMatchObject({ view: { problem: 'offline', description: 'Export' } })
    clock.advance(4_000)
    expect(await pulls.read(id)).not.toHaveProperty('view.problem')
    expect(read).toHaveBeenCalledTimes(3)
  })

  it('unterscheidet „gerade nicht lesbar“ und „nicht mehr da“', async () => {
    const { pulls, read } = computer()
    const [id, other] = (await pulls.list()).rows.map((row) => row.id) as [string, string]
    read.mockResolvedValueOnce({ reason: 'busy' }).mockResolvedValueOnce({ reason: 'missing' })
    expect(await pulls.read(id)).toEqual({ reason: 'busy' })
    expect(await pulls.read(other)).toBeUndefined()
  })

  it('gibt nach dem Schließen des Projekts, dem Ende der Freigabe und dem Abschalten nichts mehr her', async () => {
    const { pulls, open, state, read } = computer()
    const [shop, blog] = (await pulls.list()).rows.map((row) => row.id) as [string, string]
    let finish = () => {}
    read.mockImplementationOnce(
      ({ id }) => new Promise((resolve) => (finish = () => resolve({ value: { glance: glance(id), view } })))
    )
    const waiting = pulls.read(blog)
    open.splice(2, 1)
    finish()
    expect(await waiting).toBeUndefined()
    expect(await pulls.read(blog)).toBeUndefined()
    state.on = false
    expect([pulls.available(), await pulls.read(shop)]).toEqual([false, undefined])
    expect(await pulls.list()).toEqual({ rows: [], projects: [] })
    Object.assign(state, { on: true, current: false })
    expect([pulls.available(), await pulls.read(shop)]).toEqual([false, undefined])
    expect(await pulls.list()).toEqual({ rows: [], projects: [] })
    expect(await pulls.read('erfunden')).toBeUndefined()
  })
})

describe('über den Server', () => {
  async function phone() {
    const parts = computer()
    let changed = () => {}
    const chat = fakeRemoteChat({
      id: 'profil',
      pulls: { ...parts.pulls, sessions: async () => undefined },
      watch: (_id, listener) => {
        changed = listener
        return { dispose: () => {} }
      }
    })
    const device = await pairedDevice(chat, cleanups)
    return { ...parts, ...device, changed: () => changed() }
  }

  it('liest Liste und Einzelheiten ohne weiteres Recht, in der Form, die das Handy erwartet', async () => {
    const { call } = await phone()
    const list = await call('/pulls')
    const { rows } = v.parse(remotePullList, JSON.parse(list.data))
    const answer = await call('/pull/' + rows[0]!.id)
    expect([list.status, answer.status]).toEqual([200, 200])
    expect(v.parse(remotePullAnswer, JSON.parse(answer.data))).toMatchObject({
      row: { id: rows[0]!.id, title: 'github-org-shop' },
      view: { author: 'kim', comments: { items: [{ body: 'Hallo' }] } }
    })
    expect((await call('/pull/' + crypto.randomUUID())).status).toBe(404)
  })

  it('nimmt an keiner Adresse etwas an, auch nicht mit allen Rechten', async () => {
    const { call, grant, list, read } = await phone()
    await grant({ control: true, start: true })
    const [{ id }] = JSON.parse((await call('/pulls')).data).rows
    list.mockClear()
    for (const path of ['/pulls', '/pull', '/pull/' + id, `/pull/${id}/merge`, `/pull/${id}/comments`])
      expect((await call(path, { kind: 'merge', id })).status).toBe(404)
    expect((await call('/action', { id, sequence: 0, decision: 'merge' })).status).toBe(400)
    expect(list).not.toHaveBeenCalled()
    expect(read).not.toHaveBeenCalled()
  })

  it('sagt beim Verbinden, ob es den Bereich gibt, und trennt, wenn die Erweiterung ausgeht', async () => {
    const { call, follow, state, changed } = await phone()
    const stream = await follow()
    expect(stream.headers).toMatchObject({ 'x-minimap-pulls': 'true' })
    state.on = false
    changed()
    await stream.ended
    expect((await follow()).headers).toMatchObject({ 'x-minimap-pulls': 'false' })
    expect((await call('/pulls')).status).toBe(404)
  })

  it('antwortet nach dem Entzug nichts mehr, auch auf eine schon laufende Anfrage', async () => {
    const { call, devices, read } = await phone()
    const [{ id }] = JSON.parse((await call('/pulls')).data).rows
    let finish = () => {}
    read.mockImplementationOnce(
      () => new Promise((resolve) => (finish = () => resolve({ value: { glance: glance('x'), view } })))
    )
    const waiting = call('/pull/' + id)
    await expect.poll(() => read.mock.calls.length).toBe(1)
    await devices.manage(devices.devices()[0]!.id)
    finish()
    expect(await waiting).toEqual({ status: 401, data: '' })
    expect((await call('/pulls')).status).toBe(401)
  })
})
