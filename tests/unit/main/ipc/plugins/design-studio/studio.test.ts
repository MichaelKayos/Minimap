import { jsonStudio } from '@src/main/adapters/app-data/studio-profile'
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { createAssignmentChanges } from '@src/main/studio'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { routeStudio } from '@src/main/ipc/plugins/design-studio/studio'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { APP_FILES, type AppData, type AppFile } from '@src/main/ports/app-data'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { studio } from '@src/shared/contract/studio'
import type { Session } from '@src/shared/session'
import type { StudioSnapshot } from '@src/shared/studio/model'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import { routeHarness } from '@tests/support/route-harness'

/** App-Daten im Speicher, mit `update` wie der Adapter. */
function memoryAppData(): AppData & { stored: Map<AppFile, unknown> } {
  const stored = new Map<AppFile, unknown>()
  return {
    stored,
    removeHistoryVersion: vi.fn(),
    read: (file) => ({ ok: true, value: stored.get(file) as Record<string, unknown> | undefined }),
    setKey: (file, key, value) => {
      stored.set(file, { ...(stored.get(file) as object), [key]: value })
      return { ok: true }
    },
    update: (file, change) => {
      const next = change(stored.get(file))
      if (next === undefined) return { ok: false, reason: 'unchanged' }
      stored.set(file, JSON.parse(JSON.stringify(next)))
      return { ok: true }
    }
  }
}

const id = 'pr-01m9k00000000000aa'
const clickdummy = '.scratch/kunden/prototype/liste/clickdummy.html'
// Die Route liest den Ordner mit echten Dateizugriffen neu. Unter Last in der Windows-CI brauchte das mehr als die
// Vorgabe von `vi.waitFor` (1 s, testing/61); die Frist bleibt unter der des Tests.
const settled = { timeout: 4_000, interval: 20 }

describe('Route des Studios', () => {
  let directory: string
  let env: AbsolutePath
  let sessions: Session[]
  let appData: ReturnType<typeof memoryAppData>
  let watcher: ReturnType<typeof fakeFileWatcher>
  const page = fakePage(1)

  function setUp(current = () => env) {
    const scopes = createConnectionScopes(vi.fn())
    return routeHarness<Page>((router) =>
      routeStudio(router, {
        files: environmentFiles,
        watcher,
        studioInventory: () => ({
          providers: [],
          host: true,
          instances: [],
          registrations: [],
          watchers: [{ id: 1, owner: 'board', root: env, started: 1 }]
        }),
        studioProfile: jsonStudio(appData),
        registry: { environmentOf: () => ({ path: current() }) as never },
        scopeOf: scopes.scopeOf,
        sessionsOf: async () => sessions,
        assignmentChanges: createAssignmentChanges(),
        log: { error: vi.fn() },
        now: () => new Date('2026-12-12T09:00:00Z')
      })
    )
  }

  const snapshots = (): StudioSnapshot[] =>
    page.send.mock.calls
      .filter(([channel]) => channel === studio.snapshot.channel)
      .map(([, value]) => value as StudioSnapshot)

  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-studio-route-')))
    env = absolutePath(join(directory, 'projekt'))
    await mkdir(join(env, '.scratch/kunden/prototype/liste'), { recursive: true })
    await writeFile(join(env, clickdummy), '<p>Liste</p>')
    sessions = [{ id: sid('s-1'), cwd: env, lastActivity: 0, archived: false }]
    appData = memoryAppData()
    watcher = fakeFileWatcher()
    page.send.mockClear()
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('begrenzt Inventar und Fundstellen auf die aktuelle Umgebung und entfernt Wurzeln', async () => {
    const other = absolutePath(join(directory, 'anderes'))
    const current = vi.fn(() => env)
    const route = setUp(current)
    expect(await route.call(studio.inventory, { environment: other }, page)).toBe('')
    const data = await route.call(studio.inventory, { environment: env }, page)
    expect(data).toContain('board')
    expect(data).not.toContain('projekt')
    expect(await route.call(studio.evidence, { environment: other }, page)).toEqual({ reason: 'unavailable' })
    expect(await route.call(studio.evidence, { environment: env }, page)).toEqual({ sources: [] })
    current.mockReturnValueOnce(env).mockReturnValueOnce(other)
    expect(await route.call(studio.evidence, { environment: env }, page)).toEqual({ reason: 'unavailable' })
  })
  it('gibt ein geladenes Modell nur an die beim Aufruf und bei der Antwort passende Umgebung zurück', async () => {
    const other = absolutePath(join(directory, 'anderes'))
    const current = vi.fn(() => env)
    const route = setUp(current)
    const load = (environment: AbsolutePath) =>
      route.call(studio.model, { environment, command: '{"action":"load"}' }, page)
    const refused = JSON.stringify({ reason: 'unavailable' })
    expect(await load(other)).toBe(refused)
    expect(await load(env)).toContain('"model"')
    current.mockReturnValueOnce(env).mockReturnValueOnce(other)
    expect(await load(env)).toBe(refused)
  })

  it('legt einen Clickdummy als Prototyp an, ein zweiter Klick mit derselben ID bekommt exists', async () => {
    const route = setUp()
    await route.call(studio.show, undefined, page)
    await vi.waitFor(() => expect(snapshots().at(-1)?.unset).toHaveLength(1), settled)
    const input = { id, name: 'liste', source: { kind: 'file' as const, path: clickdummy } }
    expect(await route.call(studio.create, input, page)).toEqual({ ok: true })
    expect(await route.call(studio.create, input, page)).toEqual({ reason: 'exists' })
    expect(await readdir(join(env, '.minimap/studio/prototypes'))).toEqual([`${id}.json`])
    expect(snapshots().at(-1)).toMatchObject({ unset: [], prototypes: [{ id, name: 'liste', kind: 'editable' }] })
  })

  it('verknüpft nur einen neuen Prototyp ohne Quelle mit dem Standard, ohne Hash; eine geöffnete Datei und eine Dev-URL bleiben ohne (D11, D28, D37)', async () => {
    const standard = 'ds-01m9ka00000000000a'
    await mkdir(join(env, '.minimap/studio/design-systems', standard), { recursive: true })
    await writeFile(
      join(env, '.minimap/studio/design-systems.json'),
      JSON.stringify({ schema_version: 1, default: standard })
    )
    const route = setUp()
    await route.call(studio.show, undefined, page)
    const ids = ['pr-01m9k00000000000ab', 'pr-01m9k00000000000ac', 'pr-01m9k00000000000ad'] as const
    await route.call(studio.create, { id: ids[0], name: 'Datei', source: { kind: 'file', path: clickdummy } }, page)
    await route.call(studio.create, { id: ids[1], name: 'Mit Session', source: null }, page)
    const dev = { kind: 'url' as const, origin: 'http://localhost:5173', route: '/' }
    await route.call(studio.create, { id: ids[2], name: 'Dev', source: dev }, page)
    const fileOf = async (one: string) =>
      JSON.parse(await readFile(join(env, '.minimap/studio/prototypes', `${one}.json`), 'utf8')) as object
    const link = { id: standard, guidance_hash: null }
    expect(await fileOf(ids[0])).toEqual(expect.not.objectContaining({ design_system: expect.anything() }))
    expect(await fileOf(ids[0])).toMatchObject({ schema_version: 1 })
    expect(await fileOf(ids[1])).toMatchObject({ schema_version: 2, kind: 'prototype', design_system: link })
    expect(await fileOf(ids[2])).toEqual(expect.not.objectContaining({ design_system: expect.anything() }))
    expect(await fileOf(ids[2])).toMatchObject({ schema_version: 1 })
    const shown = (one: string) =>
      snapshots()
        .at(-1)
        ?.prototypes.find((entry) => entry.id === one)
    await vi.waitFor(() => expect(snapshots().at(-1)?.prototypes).toHaveLength(3), settled)
    expect(shown(ids[1])).toMatchObject({ designSystem: { id: standard, guidanceHash: null } })
    expect(shown(ids[0])).not.toHaveProperty('designSystem')
    expect(shown(ids[2])).not.toHaveProperty('designSystem')
  })

  it('eine Fassung der Ideation bringt ihre Wahl mit: „Keins“ bleibt ohne, die Wahl wird verknüpft (design-systems/11, D19)', async () => {
    const standard = 'ds-01m9ka00000000000a'
    const other = 'ds-01m9ka00000000000b'
    for (const one of [standard, other])
      await mkdir(join(env, '.minimap/studio/design-systems', one), { recursive: true })
    await writeFile(
      join(env, '.minimap/studio/design-systems.json'),
      JSON.stringify({ schema_version: 1, default: standard })
    )
    const route = setUp()
    const source = { kind: 'file' as const, path: clickdummy }
    const ids = ['pr-01m9k00000000000ae', 'pr-01m9k00000000000af', 'pr-01m9k00000000000ag'] as const
    const fileOf = async (one: string) =>
      JSON.parse(await readFile(join(env, '.minimap/studio/prototypes', `${one}.json`), 'utf8')) as object
    expect(await route.call(studio.create, { id: ids[0], name: 'Keins', source, designSystem: null }, page)).toEqual({
      ok: true
    })
    expect(await fileOf(ids[0])).toEqual(expect.not.objectContaining({ design_system: expect.anything() }))
    expect(await route.call(studio.create, { id: ids[1], name: 'Wahl', source, designSystem: other }, page)).toEqual({
      ok: true
    })
    expect(await fileOf(ids[1])).toMatchObject({ design_system: { id: other, guidance_hash: null } })
    const gone = 'ds-01m9kz00000000000a'
    expect(await route.call(studio.create, { id: ids[2], name: 'Weg', source, designSystem: gone }, page)).toEqual({
      reason: 'missing'
    })
    await expect(readFile(join(env, '.minimap/studio/prototypes', `${ids[2]}.json`))).rejects.toThrow()
  })

  it('ohne Standard bleibt ein neuer Prototyp ohne Designsystem', async () => {
    const route = setUp()
    await route.call(studio.create, { id, name: 'Liste', source: null }, page)
    const text = await readFile(join(env, '.minimap/studio/prototypes', `${id}.json`), 'utf8')
    expect(JSON.parse(text)).toMatchObject({ schema_version: 1 })
    expect(text).not.toContain('design_system')
  })

  it('weist eine Dev-URL mit Query oder fremdem Host schon an der Eingabe ab', async () => {
    const route = setUp()
    const create = (origin: string, route_: string) =>
      route.call(studio.create, { id, name: 'Dev', source: { kind: 'url', origin, route: route_ } }, page)
    await expect(create('http://localhost:5173', '/a?b=1')).rejects.toThrow()
    await expect(create('http://example.com', '/')).rejects.toThrow()
    expect(await create('http://localhost:5173', '/kunden')).toEqual({ ok: true })
  })

  it('verweigert native und unbekannte Ziele vor der Zuordnung', async () => {
    const route = setUp()
    await route.call(studio.create, { id, name: 'Liste', source: null }, page)
    sessions = [{ id: sid('chat'), kind: 'native', cwd: env, archived: false, lastActivity: 0 }]
    for (const session of [sid('chat'), sid('nicht-gelistet')]) {
      expect(await route.call(studio.assign, { id, session }, page)).toEqual({ reason: 'unsupported-session' })
    }
    expect(appData.stored.has(APP_FILES.studio)).toBe(false)
  })

  it('weist eine ältere Reparatur nach neuer Zuordnung aus einem anderen Fenster ab', async () => {
    const route = setUp()
    await route.call(studio.create, { id, name: 'Liste', source: null }, page)
    sessions.push({ id: sid('s-2'), cwd: env, archived: false, lastActivity: 0 })
    await route.call(studio.assign, { id, session: sid('s-2') }, page)
    const retry = { id, session: sid('s-1'), expected: null }
    expect(await route.call(studio.assign, retry, page)).toEqual({ reason: 'changed' })
    expect(appData.stored.get(APP_FILES.studio)).toEqual({ [env]: { [id]: 's-2' } })
  })

  it('merkt die Zuordnung lokal in den App-Daten je Umgebung, nicht in der Datei (N14)', async () => {
    const route = setUp()
    await route.call(studio.show, undefined, page)
    await route.call(studio.create, { id, name: 'liste', source: { kind: 'file', path: clickdummy } }, page)
    expect(await route.call(studio.assign, { id, session: sid('s-1') }, page)).toEqual({ ok: true })
    expect(appData.stored.get(APP_FILES.studio)).toEqual({ [env]: { [id]: 's-1' } })
    expect(snapshots().at(-1)?.prototypes[0]?.session).toBe('s-1')
    expect(await route.call(studio.assign, { id, session: null }, page)).toEqual({ ok: true })
    expect(snapshots().at(-1)?.prototypes[0]?.session).toBeUndefined()
  })

  it('löst eine Dateiquelle gegen den Worktree der zugeordneten Session auf (S12)', async () => {
    const route = setUp()
    await route.call(studio.create, { id, name: 'liste', source: { kind: 'file', path: clickdummy } }, page)
    expect(await route.call(studio.resolveSource, { id }, page)).toEqual({
      kind: 'file',
      root: env,
      path: clickdummy,
      where: 'window'
    })
    const worktree = join(directory, 'projekt-kunden')
    sessions = [{ id: sid('s-1'), cwd: join(worktree, 'src'), worktree, lastActivity: 0, archived: false } as Session]
    await route.call(studio.assign, { id, session: sid('s-1') }, page)
    expect(await route.call(studio.resolveSource, { id }, page)).toEqual({
      kind: 'file',
      root: worktree,
      path: clickdummy,
      where: 'session'
    })
    // Nach `/bg` läuft dieselbe Session unter einer neuen ID weiter (`replaces`).
    sessions = [{ ...sessions[0]!, id: sid('s-2'), replaces: [sid('s-1')] } as Session]
    expect(await route.call(studio.resolveSource, { id }, page)).toMatchObject({ root: worktree, where: 'session' })
  })

  it('vergisst beim Entfernen auch die Zuordnung', async () => {
    const route = setUp()
    await route.call(studio.show, undefined, page)
    await route.call(studio.create, { id, name: 'liste', source: null }, page)
    await route.call(studio.assign, { id, session: sid('s-1') }, page)
    const version = snapshots().at(-1)?.prototypes[0]?.version ?? ''
    expect(await route.call(studio.remove, { id, version }, page)).toEqual({ ok: true })
    expect(appData.stored.get(APP_FILES.studio)).toEqual({})
  })

  it('gibt eine Dev-URL als Adresse zurück und kennt einen gelöschten Prototyp nicht', async () => {
    const route = setUp()
    await route.call(
      studio.create,
      { id, name: 'Dev', source: { kind: 'url', origin: 'http://localhost:5173', route: '/k' } },
      page
    )
    expect(await route.call(studio.resolveSource, { id }, page)).toEqual({
      kind: 'url',
      url: 'http://localhost:5173/k'
    })
    expect(await route.call(studio.resolveSource, { id: 'pr-01m9k00000000000ab' }, page)).toEqual({ reason: 'gone' })
  })

  describe('Quelle aus „Prototyp erstellen“ (Q7, Q8)', () => {
    const written = '.scratch/kunden/prototype/neu/clickdummy.html'
    const other = 'pr-01m9k00000000000ab'
    const last = () => snapshots().at(-1)
    const sourceOf = (prototype: string) => {
      const entry = last()?.prototypes.find((one) => one.id === prototype)
      return entry?.kind === 'editable' ? entry : undefined
    }
    async function write(root: string, ...paths: string[]): Promise<void> {
      for (const path of paths) {
        await mkdir(join(root, dirname(path)), { recursive: true })
        await writeFile(join(root, path), '<p>Neu</p>')
      }
      watcher.at(join(root, '.scratch'))!.touch(paths[0])
    }
    async function started(route: ReturnType<typeof setUp>, prototypes: string[]): Promise<void> {
      await route.call(studio.show, undefined, page)
      for (const prototype of prototypes) {
        await route.call(studio.create, { id: prototype, name: 'Neu', source: null }, page)
        await route.call(studio.assign, { id: prototype, session: sid('s-1') }, page)
      }
    }
    const sourceIs = (prototype: string, path: string) =>
      vi.waitFor(() => expect(sourceOf(prototype)?.source).toEqual({ kind: 'file', path }), settled)
    /** Wartet, bis der Stand diese Clickdummies als nicht eingerichtet zeigt: Er ist nach dem Schreiben gelesen. */
    const unsetAre = (paths: string[]) =>
      vi.waitFor(() => expect(last()?.unset.map(({ path }) => path)).toEqual(paths), settled)

    it('übernimmt den Clickdummy, den die Session des Prototyps schreibt; einer, der schon lag, bleibt nicht eingerichtet', async () => {
      const route = setUp()
      await started(route, [id])
      expect(last()).toMatchObject({ prototypes: [{ id, source: null }], unset: [{ path: clickdummy }] })
      await write(env, written)
      await sourceIs(id, written)
      expect(last()?.unset.map(({ path }) => path)).toEqual([clickdummy])
    })

    it('findet ihn auch im Worktree der Session; geschrieben wird nur die Ablage des Fensters (S8)', async () => {
      const worktree = join(directory, 'projekt-kunden')
      await mkdir(join(worktree, dirname(clickdummy)), { recursive: true })
      await writeFile(join(worktree, clickdummy), '<p>Kopie</p>')
      sessions = [{ id: sid('s-1'), cwd: worktree, worktree, lastActivity: 0, archived: false } as Session]
      const route = setUp()
      await started(route, [id])
      await write(worktree, written)
      await sourceIs(id, written)
      expect(last()?.unset.map(({ path }) => path)).toEqual([clickdummy])
      expect(await readdir(worktree)).toEqual(['.scratch'])
      expect(await route.call(studio.resolveSource, { id }, page)).toMatchObject({ root: worktree, where: 'session' })
    })

    it('findet ihn auch, wenn die Session erst nach der Zuordnung mit ihrem Worktree in der Liste steht', async () => {
      const worktree = join(directory, 'projekt-kunden')
      await mkdir(join(worktree, dirname(clickdummy)), { recursive: true })
      await writeFile(join(worktree, clickdummy), '<p>Kopie</p>')
      const route = setUp()
      await started(route, [id])
      // Der Agent schreibt schon, bevor die Liste der Sessions seinen Worktree kennt.
      await mkdir(join(worktree, dirname(written)), { recursive: true })
      await writeFile(join(worktree, written), '<p>Neu</p>')
      sessions = [{ id: sid('s-1'), cwd: worktree, worktree, lastActivity: 0, archived: false } as Session]
      // Die Oberfläche sieht den Worktree in der Liste der Sessions und lässt neu lesen.
      await route.call(studio.show, undefined, page)
      await sourceIs(id, written)
    })

    it('übernimmt nichts, wenn nicht eindeutig ist, wem der neue Clickdummy gehört', async () => {
      const route = setUp()
      await started(route, [id, other])
      await write(env, written)
      await unsetAre([clickdummy, written])
      expect([sourceOf(id)?.source, sourceOf(other)?.source]).toEqual([null, null])
    })

    it('übernimmt nichts, wenn die Session zwei neue Clickdummies schreibt', async () => {
      const route = setUp()
      await started(route, [id])
      const second = '.scratch/kunden/prototype/zwei/clickdummy.html'
      await write(env, written, second)
      await unsetAre([clickdummy, written, second])
      expect(sourceOf(id)?.source).toBeNull()
    })
  })
})
