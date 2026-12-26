/**
 * Sessions zu einem Pull Request (remote-control/13): was der Rechner beim direkten Aufruf selbst prüft. Der Anbieter ist
 * nachgestellt; der Kern kennt keine Erweiterung.
 */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { ImplOf } from '@src/shared/capabilities'
import type { PrGlance } from '@src/shared/pull-request-view'
import type { RemoteStart } from '@src/shared/remote'
import type { Session } from '@src/shared/session'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { sid } from '@tests/fakes/session-id'
import { pairedDevice } from '../adapters/remote-control/paired-device'
import { inTerminal, root, shared, startable } from './computer'

type Source = ImplOf<'pull-request-sessions', 'main'>
const one = absolutePath('/root/.claude/worktrees/pr-1')
const ten = absolutePath('/root/.claude/worktrees/pr-10')
const glance: PrGlance = {
  id: 'pr-csv',
  title: 'CSV-Export',
  stage: 'design',
  draft: true,
  review: false,
  blocked: false,
  blockers: []
}

/** Das Projekt `/root` mit den Worktrees `pr-1` und `pr-10`, die im Hauptordner liegen; der Pull Request liegt in `pr-1`. */
async function computer() {
  const folders = fakeNativeFolders()
  folders.list = async () => ({ value: [root, one, ten].map((path) => ({ path, key: path, busy: false })) })
  folders.claim = vi.fn<typeof folders.claim>(async (_root, key) => ({
    value: { path: absolutePath(key ?? root), key: key ?? root, dispose: () => {} }
  }))
  const rows: Session[] = []
  const place = vi.fn<Source['place']>(async () => ({ value: { worktree: one, branch: 'csv', sessions: [] } }))
  const places = vi.fn<Source['places']>(async (input) => {
    const found = await place({ ...input, id: glance.id })
    return 'value' in found ? { value: [{ id: glance.id, ...found.value }] } : { reason: 'unavailable' }
  })
  const link = vi.fn<Source['link']>(async () => ({ value: true }))
  const state = { on: true }
  const views: ImplOf<'pull-request-view', 'main'> = {
    refresh: async () => ({ value: {} }),
    list: async ({ root: path }) => ({ value: { project: path, items: [glance], syncedAt: null } }),
    read: async () => ({ reason: 'busy' })
  }
  const parts = await shared({
    folders,
    sources: {
      pulls: () => (state.on ? views : undefined),
      pullSessions: () => (state.on ? { place, places, link } : undefined)
    }
  })
  const { sources, sessions, provider, chat } = parts
  provider.capabilities = async () => ({ value: startable })
  sources.list.environmentList = async (path) => ({ revision: 1, sessions: path === root ? rows : [] })
  const pulls = (await chat.pulls.list()).rows
  const pull = pulls.find(({ project }) => project === 'A')!.id
  const startIn = (await chat.pulls.sessions(pull))!.startIn!
  place.mockClear()
  const order = (part: Partial<RemoteStart> = {}): RemoteStart => ({
    request: crypto.randomUUID(),
    project: startIn,
    provider: 'fake',
    model: 'm',
    effort: null,
    profile: 'ask-first',
    folder: { pull },
    prompt: 'Bau den Export',
    ...part
  })
  const begin = (part?: Partial<RemoteStart>, authorized = () => true) => chat.starts.start(order(part), authorized)
  const chats = () => {
    const found = sessions.list(root)
    return 'value' in found ? found.value : []
  }
  return { ...parts, folders, rows, place, places, link, state, pull, pulls, startIn, order, begin, chats }
}

describe('Laufende Sessions', () => {
  async function shown(rows: Session[], linked: string[] = []) {
    const parts = await computer()
    parts.rows.push(...rows)
    parts.place.mockResolvedValue({ value: { worktree: one, branch: 'csv', sessions: linked } })
    // Der Ort gilt ein paar Sekunden.
    parts.clock.advance(10_000)
    const { sessions } = (await parts.chat.pulls.sessions(parts.pull))!
    const list = await parts.chat.list()
    return sessions.map((id) => list.find((row) => row.id === id)?.title)
  }
  const at = (id: string, cwd: string, part: Partial<Session> = {}) =>
    inTerminal(id, { cwd, location: 'terminal', ...part })

  it('sind die verknüpften, auch unter einer früheren ID, und die im Worktree, sonst keine', async () => {
    const rows = [
      at('verknüpft', '/root'),
      at('fortgeführt', '/root', { replaces: [sid('früher')] }),
      at('darin', one, { worktree: one }),
      at('tiefer', one + '/src'),
      at('nachbar', ten),
      at('hauptordner', '/root')
    ]
    expect((await shown(rows, [sid('verknüpft'), sid('früher')])).sort()).toEqual([
      'darin',
      'fortgeführt',
      'tiefer',
      'verknüpft'
    ])
  })

  it('nennen in der Liste ihren Pull Request, sonst keine, und ohne die Erweiterung auch sie nicht', async () => {
    const { rows, chat, pull, state, clock } = await computer()
    clock.advance(10_000)
    rows.push(at('darin', one, { worktree: one }), at('nachbar', ten, { worktree: ten }), at('haupt', '/root'))
    const linked = async () => Object.fromEntries((await chat.list()).map(({ title, pull: of }) => [title, of?.id]))
    expect(await linked()).toEqual({ darin: pull, nachbar: undefined, haupt: undefined })
    state.on = false
    expect((await linked())['darin']).toBeUndefined()
  })

  it('halten die Liste nicht auf: Dauert es, gilt der letzte Stand weiter', async () => {
    const { rows, chat, pull, places, clock } = await computer()
    rows.push(at('darin', one, { worktree: one }))
    clock.advance(20_000)
    expect((await chat.list())[0]?.pull?.id).toBe(pull)
    clock.advance(20_000)
    places.mockReturnValue(new Promise(() => {}))
    expect((await chat.list())[0]?.pull?.id).toBe(pull)
  })

  it('zählen im Hauptordner nicht mit, was in einem Worktree darunter läuft', async () => {
    const { rows, place, chat, pull, clock } = await computer()
    clock.advance(10_000)
    rows.push(at('haupt', '/root/src'), at('eins', one), at('zehn', ten, { worktree: ten }))
    place.mockResolvedValue({ value: { worktree: root, branch: 'csv', sessions: [] } })
    const { sessions } = (await chat.pulls.sessions(pull))!
    const list = await chat.list()
    expect(sessions.map((id) => list.find((row) => row.id === id)?.title)).toEqual(['haupt'])
  })

  it('zeigen nichts, was in der Liste der Sessions fehlt', async () => {
    const rows = [
      at('archiviert', one, { archived: true }),
      at('beendet', one, { status: 'ended' }),
      at('weg', one, { worktreeRemoved: true })
    ]
    expect(await shown(rows, [sid('archiviert'), sid('beendet')])).toEqual([])
  })

  it('nennen keinen Pfad und ohne Worktree kein Projekt für einen Start', async () => {
    const { chat, pull, place, startIn, clock } = await computer()
    const answer = await chat.pulls.sessions(pull)
    expect(answer).toEqual({ sessions: [], worktree: true, startIn })
    expect(JSON.stringify(answer)).not.toContain('/')
    clock.advance(10_000)
    place.mockResolvedValue({ value: { worktree: null, branch: 'csv', sessions: [] } })
    expect(await chat.pulls.sessions(pull)).toEqual({ sessions: [], worktree: false })
    // Ein Ordner, den der Rechner nicht als Worktree dieses Projekts kennt, zählt nicht.
    clock.advance(10_000)
    place.mockResolvedValue({ value: { worktree: '/fremd', branch: 'csv', sessions: [] } })
    expect(await chat.pulls.sessions(pull)).toEqual({ sessions: [], worktree: false })
    clock.advance(10_000)
    place.mockRejectedValue(new Error('kaputt'))
    expect(await chat.pulls.sessions(pull)).toEqual({ sessions: [] })
  })

  it('erkennen den Worktree wie der Start, auch bei anderer Schreibweise des Ordners', async () => {
    const { chat, pull, place, startIn, clock } = await computer()
    clock.advance(10_000)
    place.mockResolvedValue({ value: { worktree: one + '/', branch: 'csv', sessions: [] } })
    expect(await chat.pulls.sessions(pull)).toEqual({ sessions: [], worktree: true, startIn })
  })

  it('lesen die Ordner des Projekts bei dichten Abrufen einmal; der Start liest sie frisch', async () => {
    const { chat, pull, sessions, begin, clock } = await computer()
    clock.advance(10_000)
    const list = vi.spyOn(sessions, 'folders')
    for (let round = 0; round < 4; round++) await chat.pulls.sessions(pull)
    expect(list).toHaveBeenCalledTimes(1)
    expect(await begin()).toHaveProperty('row')
    expect(list).toHaveBeenCalledTimes(2)
    // Ein Fehlschlag gilt nicht weiter: Sonst hieße es eine Weile „Kein Worktree“.
    clock.advance(10_000)
    list.mockResolvedValueOnce({ reason: 'missing-folder' })
    await chat.pulls.sessions(pull)
    expect(await chat.pulls.sessions(pull)).toMatchObject({ worktree: true })
  })

  it('gibt es ohne Projekt, ohne Erweiterung und zu einer erfundenen Kennung nicht', async () => {
    const { chat, pull, state, windows } = await computer()
    expect(await chat.pulls.sessions(crypto.randomUUID())).toBeUndefined()
    state.on = false
    expect(await chat.pulls.sessions(pull)).toBeUndefined()
    state.on = true
    windows.splice(0, 2)
    expect(await chat.pulls.sessions(pull)).toBeUndefined()
  })
})

describe('Start', () => {
  it('beginnt im Worktree des Pull Requests und verknüpft die Session mit ihm', async () => {
    const { begin, chats, sessions, link, place, chat, pull } = await computer()
    const started = await begin()
    expect(started).toEqual({ row: expect.objectContaining({ title: 'Bau den Export', kind: 'native' }) })
    const [{ sessionId } = { sessionId: sid('fehlt') }] = chats()
    const found = sessions.find(root, sessionId)
    expect('value' in found && found.value.entry.cwd).toBe(one)
    expect(place).toHaveBeenCalledWith({ root, id: 'pr-csv' })
    expect(link).toHaveBeenCalledExactlyOnceWith({ root, id: 'pr-csv', session: sessionId })
    if ('row' in started) expect((await chat.pulls.sessions(pull))?.sessions).toEqual([started.row.id])
  })

  it('beginnt bei doppeltem Absenden eine Session und verknüpft sie einmal', async () => {
    const { chat, order, chats, link } = await computer()
    const input = order()
    const send = () => chat.starts.start(input, () => true)
    const ids = (await Promise.all([send(), send()])).map((started) => 'row' in started && started.row.id)
    expect(ids).toEqual([expect.any(String), ids[0]])
    expect(await send()).toHaveProperty('row')
    expect(chats()).toHaveLength(1)
    expect(link).toHaveBeenCalledOnce()
  })

  it.each([
    ['ablehnt', async () => ({ reason: 'busy' as const })],
    ['wirft', () => Promise.reject(new Error('kaputt'))]
  ])('lässt die Session laufen und sagt es, wenn die Verknüpfung %s', async (_name, answer) => {
    const { chat, order, chats, link } = await computer()
    link.mockImplementation(answer)
    const input = order()
    const first = await chat.starts.start(input, () => true)
    expect(first).toEqual({ row: expect.objectContaining({ status: 'running' }), unlinked: true })
    // Dieselbe Session; nur ihr Alter kann inzwischen gewachsen sein.
    const id = 'row' in first && first.row.id
    expect(await chat.starts.start(input, () => true)).toMatchObject({ row: { id }, unlinked: true })
    expect(chats()).toHaveLength(1)
  })

  it('schreibt nicht in einen belegten Worktree und lässt keinen Chat zurück', async () => {
    const { begin, chats, folders, link } = await computer()
    const claim = folders.claim
    folders.claim = async (path, key, writer, owner) => (writer ? { reason: 'busy' } : claim(path, key, writer, owner))
    expect(await begin()).toEqual({ reason: 'busy' })
    expect([chats(), link.mock.calls]).toEqual([[], []])
  })
})

describe('lehnt ab, ohne Chat, Worktree oder Verknüpfung', () => {
  type Computer = Awaited<ReturnType<typeof computer>>
  async function refused(change: (parts: Computer) => Partial<RemoteStart> | void, authorized = () => true) {
    const parts = await computer()
    const create = vi.fn(async () => ({ reason: 'worktree' as const }))
    parts.sources.start.worktrees.create = create
    const answer = await parts.begin(change(parts) ?? {}, authorized)
    expect([parts.chats(), create.mock.calls, parts.link.mock.calls]).toEqual([[], [], []])
    return answer
  }

  it('ohne das Recht, auch wenn es während der Suche nach dem Ordner endet', async () => {
    expect(
      await refused(
        () => {},
        () => false
      )
    ).toEqual({ reason: 'right' })
    let allowed = true
    const during = refused(
      ({ place }) => {
        place.mockImplementation(async () => {
          allowed = false
          return { value: { worktree: one, branch: 'csv', sessions: [] } }
        })
      },
      () => allowed
    )
    expect(await during).toEqual({ reason: 'right' })
  })

  it('bei geschlossenem Projekt', async () => {
    expect(await refused(({ windows }) => void windows.splice(0, 2))).toEqual({ reason: 'closed' })
  })

  it('für einen Pull Request eines anderen Projekts', async () => {
    const other = await refused(({ pulls, pull }) => ({ folder: { pull: pulls.find(({ id }) => id !== pull)!.id } }))
    expect(other).toEqual({ reason: 'changed' })
  })

  it('für einen Pull Request, den es nicht oder nicht mehr gibt', async () => {
    expect(await refused(() => ({ folder: { pull: crypto.randomUUID() } }))).toEqual({ reason: 'no-pull' })
    const gone = await refused(({ place }) => void place.mockResolvedValue({ reason: 'missing' }))
    expect(gone).toEqual({ reason: 'no-pull' })
    expect(await refused(({ state }) => void (state.on = false))).toEqual({ reason: 'no-pull' })
  })

  it('ohne Worktree, wenn der Branch aus einem Fork kommt oder GitHub ihn nicht hergibt', async () => {
    const without = (more: { fork?: true }, start: () => Promise<{ head: string } | undefined>) =>
      refused(({ place, sources }) => {
        place.mockResolvedValue({ value: { worktree: null, branch: 'csv', sessions: [], ...more } })
        sources.branches = { advance: async () => true, pushed: async () => true, start }
      })
    const start = vi.fn(async () => ({ head: 'c0ffee' }))
    expect(await without({ fork: true }, start)).toEqual({ reason: 'no-worktree' })
    expect(start).not.toHaveBeenCalled()
    expect(await without({}, async () => undefined)).toEqual({ reason: 'github' })
  })

  it('in einem Ordner, der kein Worktree dieses Projekts ist, und bei widersprüchlichen Angaben', async () => {
    const foreign = refused(
      ({ place }) => void place.mockResolvedValue({ value: { worktree: '/fremd', branch: 'csv', sessions: [] } })
    )
    expect(await foreign).toEqual({ reason: 'worktree' })
    const conflict = refused(({ place }) => void place.mockResolvedValue({ reason: 'conflict' }))
    expect(await conflict).toEqual({ reason: 'worktree' })
  })
})

it.each([
  ['von seinem Branch auf GitHub', { head: 'c0ffee' }, {}],
  ['vom Branch, den es hier schon gibt', { head: 'c0ffee', existing: true, apart: true }, { existing: true }]
] as const)('legt für einen Pull Request ohne Worktree einen an: %s', async (_name, found, more) => {
  const { place, sources, begin, chat, pull, startIn, link, clock } = await computer()
  place.mockResolvedValue({ value: { worktree: null, branch: 'csv', sessions: [] } })
  sources.branches = { advance: async () => true, pushed: async () => true, start: async () => found }
  const create = vi.fn<typeof sources.start.worktrees.create>(async () => ({ path: ten, branch: 'csv' }))
  sources.start.worktrees.create = create
  clock.advance(10_000)
  expect(await chat.pulls.sessions(pull)).toEqual({ sessions: [], worktree: false, startIn })
  expect(await begin()).toHaveProperty('row')
  expect(create.mock.calls[0]![1].pull).toEqual({ branch: 'csv', head: 'c0ffee', ...more })
  expect(link).toHaveBeenCalledOnce()
})

describe('über den Server', () => {
  it('liest jedes Gerät die Sessions, das Projekt für einen Start nur mit dem Recht; einen Pfad nimmt er nicht an', async () => {
    const { chat, pull, startIn, order, chats } = await computer()
    const cleanups: (() => unknown)[] = []
    try {
      const { call, grant } = await pairedDevice(chat, cleanups)
      const read = async () => JSON.parse((await call('/pull-sessions/' + pull)).data)
      expect(await read()).toEqual({ sessions: [], worktree: true })
      expect((await call('/start', order())).status).toBe(403)
      await grant({ start: true })
      expect(await read()).toEqual({ sessions: [], worktree: true, startIn })
      for (const folder of [one, { path: one }, { pull, path: one }, { pull: 'pr-csv' }])
        expect((await call('/start', { ...order(), folder })).status).toBe(400)
      expect(chats()).toEqual([])
      expect((await call('/pull-sessions/' + crypto.randomUUID())).status).toBe(404)
    } finally {
      for (const cleanup of cleanups.reverse()) await cleanup()
    }
  })
})
