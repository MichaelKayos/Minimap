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
type Parts = Parameters<typeof remotePulls>[0]
type Handover = ImplOf<'pull-request-handover', 'main'>
const cleanups: (() => unknown)[] = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})

const glance = (id: string, part: Partial<PrGlance> = {}): PrGlance => ({
  id,
  title: id,
  stage: 'design',
  draft: true,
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
  const refresh = vi.fn<Views['refresh']>(async () => ({ value: {} }))
  const hand = vi.fn<Handover['hand']>(async () => ({ value: true }))
  const asked = vi.fn<Handover['asked']>(async () => ({ reason: 'github' }))
  const renewed = vi.fn<Parts['renewed']>(async () => undefined)
  const handToAutopilot = vi.fn<Parts['handToAutopilot']>(async (_target, work) => work())
  const worked = vi.fn<Parts['worked']>(async () => false)
  const pulls = remotePulls({
    source: () => (state.on ? { list, read, refresh } : undefined),
    handover: () => (state.on ? { hand, asked } : undefined),
    renewed,
    handToAutopilot,
    worked,
    current: () => state.current,
    now: clock.now,
    remote: { openProjects: () => [...open], isOpen: (path) => open.some((project) => project.path === path) }
  })
  return { pulls, open, state, clock, list, read, refresh, hand, renewed, handToAutopilot, worked }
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

  it('zählt rote CI als wartend, bis jemand daran arbeitet, und fragt nur dafür nach', async () => {
    const { pulls, list, worked } = computer()
    const items = [
      glance('rot', { ci: 'failed' }),
      glance('grün', { ci: 'passed' }),
      glance('fragt', { ci: 'failed', handover: 'question' }),
      glance('beim Autopiloten', { ci: 'failed', handover: 'running' })
    ]
    list.mockResolvedValue({ value: { project: 'shop', items, syncedAt: 1 } })
    const { rows } = await pulls.list()
    const idOf = (title: string) => rows.find((row) => row.title === title)!.id
    expect(await pulls.waiting()).toEqual({ pulls: [idOf('fragt')], red: [idOf('rot')] })
    expect(new Set(worked.mock.calls.map(([{ pull }]) => pull))).toEqual(new Set(['rot']))
    worked.mockResolvedValue(true)
    expect(await pulls.waiting()).toEqual({ pulls: [idOf('fragt')], red: [] })
    expect((await pulls.list()).rows.filter((row) => row.worked).map(({ title }) => title)).toEqual(['rot'])
  })

  it('liest für die Liste keine Einzelheiten und fragt gleichzeitige Leser nur einmal', async () => {
    const { pulls, list, read } = computer()
    const [first, second] = await Promise.all([pulls.list(), pulls.list()])
    expect(second.rows.map(({ id }) => id)).toEqual(first.rows.map(({ id }) => id))
    expect(list).toHaveBeenCalledTimes(3)
    expect(read).not.toHaveBeenCalled()
  })

  it('nennt, welche auf eine Antwort warten, und lässt dafür nur alle fünf Minuten abgleichen', async () => {
    const { pulls, clock, list, refresh, open } = computer()
    open.splice(1)
    const items = [glance('a', { handover: 'question' }), glance('b', { handover: 'running' })]
    list.mockResolvedValue({ value: { project: 'shop', items, syncedAt: 400_000 } })
    const [asking] = (await pulls.list()).rows
    refresh.mockClear()
    expect(await pulls.waiting()).toEqual({ pulls: [asking!.id], red: [] })
    clock.advance(4 * 60_000)
    await pulls.waiting()
    expect(refresh).not.toHaveBeenCalled()
    clock.advance(60_000)
    await pulls.waiting()
    await pulls.waiting()
    expect(refresh).toHaveBeenCalledOnce()
  })

  it('gleicht nur ab, wenn jemand die Liste ansieht, und nennt Grund und Alter des letzten Stands', async () => {
    const { pulls, clock, list, open, refresh, state } = computer()
    open.splice(1)
    refresh.mockRejectedValueOnce(new Error('kaputt'))
    list.mockResolvedValue({ value: { project: 'shop', items: [], syncedAt: 400_000, problem: 'limited' } })
    expect((await pulls.list()).projects).toEqual([{ name: 'shop', syncedMs: 600_000, problem: 'limited' }])
    expect(refresh).toHaveBeenCalledExactlyOnceWith({ root: '/shop' })
    clock.advance(6_000)
    const branches = [{ name: 'alt', updatedAt: 940_000, ahead: 1, behind: 2 }]
    const git = { at: 976_000, failed: true } as const
    list.mockResolvedValue({ value: { project: 'shop', items: [], branches, syncedAt: null, git } })
    refresh.mockClear()
    expect(await pulls.list()).toEqual({
      rows: [],
      branches: [{ name: 'alt', project: 'shop', ahead: 1, behind: 2, quietMs: 66_000 }],
      projects: [{ name: 'shop', fetchedMs: 30_000, fetchFailed: true }]
    })
    await pulls.read('erfunden')
    state.current = false
    await pulls.list()
    expect(refresh).toHaveBeenCalledOnce()
  })

  it('gleicht auf Wunsch sofort ab, bei doppeltem Antippen einmal, und liest die Liste danach neu', async () => {
    const { pulls, list, refresh } = computer()
    await pulls.list()
    list.mockClear()
    refresh.mockClear()
    refresh.mockRejectedValueOnce(new Error('kaputt'))
    await Promise.all([pulls.sync(), pulls.sync()])
    expect(refresh.mock.calls.map(([input]) => input)).toEqual(
      ['/shop', '/shop-kopie', '/blog'].map((root) => ({ root, now: true }))
    )
    await pulls.list()
    expect(list).toHaveBeenCalled()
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
    expect(await pulls.list()).toEqual({ rows: [], branches: [], projects: [] })
    Object.assign(state, { on: true, current: false })
    expect([pulls.available(), await pulls.read(shop)]).toEqual([false, undefined])
    expect(await pulls.list()).toEqual({ rows: [], branches: [], projects: [] })
    expect(await pulls.read('erfunden')).toBeUndefined()
  })
})

describe('Übergabe an den Autopiloten', () => {
  async function ready() {
    const parts = computer()
    const pull = (await parts.pulls.list()).rows[0]!.id
    const hand = (move: 'give' | 'take-back' | 'resume' = 'give', authorized = () => true) =>
      parts.pulls.hand({ pull, move }, authorized)
    return { ...parts, pull, ask: hand }
  }

  it('läuft bei doppeltem Antippen einmal, und die nächste Liste ist neu gelesen', async () => {
    const { ask, hand, pulls, list } = await ready()
    expect(await Promise.all([ask(), ask()])).toEqual([{}, {}])
    expect(hand).toHaveBeenCalledExactlyOnceWith({ root: '/shop', id: 'github-org-shop', move: 'give' })
    list.mockClear()
    await pulls.list()
    expect(list).toHaveBeenCalled()
  })

  it('geht nicht ohne Recht, in einem geschlossenen Projekt oder ohne den letzten Entwurf', async () => {
    const { ask, hand, renewed, open } = await ready()
    expect(await ask('give', () => false)).toEqual({ reason: 'missing' })
    expect(renewed).not.toHaveBeenCalled()
    renewed.mockResolvedValueOnce('busy').mockResolvedValueOnce('unpushed')
    expect(await ask()).toEqual({ reason: 'busy' })
    expect(await ask()).toEqual({ reason: 'unpushed' })
    open.splice(0)
    expect(await ask()).toEqual({ reason: 'missing' })
    expect(hand).not.toHaveBeenCalled()
  })

  it('nennt den Grund; bricht der Aufruf ab, bleibt offen, ob es ankam', async () => {
    const { ask, hand, state } = await ready()
    hand.mockResolvedValueOnce({ reason: 'started' }).mockRejectedValueOnce(new Error('weg'))
    expect(await ask('take-back')).toEqual({ reason: 'started' })
    expect(await ask('take-back')).toEqual({ reason: 'uncertain' })
    state.on = false
    expect(await ask('take-back')).toEqual({ reason: 'github' })
  })

  it('lässt ihn nach einer Frage erst weiterarbeiten, wenn hier niemand mehr daran sitzt', async () => {
    const { ask, hand, renewed, handToAutopilot } = await ready()
    handToAutopilot.mockResolvedValueOnce({ reason: 'busy' })
    expect(await ask('resume')).toEqual({ reason: 'busy' })
    expect(hand).not.toHaveBeenCalled()
    expect(await ask('resume')).toEqual({})
    expect(hand).toHaveBeenCalledExactlyOnceWith({ root: '/shop', id: 'github-org-shop', move: 'resume' })
    // Den Entwurf der Idee führt nach einer Frage niemand mehr nach.
    expect(renewed).not.toHaveBeenCalled()
  })

  it('nennt, woran der Autopilot arbeitet', async () => {
    const { pulls, list, clock } = await ready()
    const root = absolutePath('/shop')
    expect(await pulls.handedIn(root)).toEqual([])
    clock.advance(6_000)
    const items = [glance('x', { number: 12, handover: 'running' }), glance('y', { number: 13 })]
    list.mockResolvedValue({ value: { project: 'shop', items, syncedAt: 1 } })
    expect(await pulls.handedIn(root)).toEqual(['x'])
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

  it('gleicht für jedes gekoppelte Gerät ab, aber nicht ohne die Erweiterung', async () => {
    const { call, refresh, state } = await phone()
    expect(await call('/sync', {})).toEqual({ status: 200, data: '{}' })
    expect(refresh).toHaveBeenCalledWith({ root: '/blog', now: true })
    state.on = false
    expect((await call('/sync', {})).status).toBe(404)
  })

  it('übergibt nur für Geräte mit dem Recht zu starten', async () => {
    const { call, grant, hand } = await phone()
    const [{ id }] = JSON.parse((await call('/pulls')).data).rows
    await grant({ control: true })
    expect((await call('/handover', { pull: id, move: 'give' })).status).toBe(403)
    expect(hand).not.toHaveBeenCalled()
    await grant({ start: true })
    expect((await call('/handover', { pull: id, move: 'give', label: 'x' })).status).toBe(400)
    expect(await call('/handover', { pull: id, move: 'give' })).toEqual({ status: 200, data: '{}' })
  })

  it('nimmt an keiner anderen Adresse etwas an, auch nicht mit allen Rechten', async () => {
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
