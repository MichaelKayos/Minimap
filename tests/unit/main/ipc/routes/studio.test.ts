import { mkdir, mkdtemp, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { routeStudio } from '@src/main/ipc/routes/studio'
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
    read: (file) => stored.get(file),
    inspect: vi.fn(),
    removeHistoryVersion: vi.fn(),
    readChecked: (file) => ({ ok: true, value: stored.get(file) as Record<string, unknown> | undefined }),
    setKey: (file, key, value) => void stored.set(file, { ...(stored.get(file) as object), [key]: value }),
    update: (file, change) => {
      const next = change(stored.get(file))
      if (next !== undefined) stored.set(file, JSON.parse(JSON.stringify(next)))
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

  function setUp() {
    const scopes = createConnectionScopes(vi.fn())
    return routeHarness<Page>((router) =>
      routeStudio(router, {
        files: environmentFiles,
        watcher,
        appData,
        registry: { environmentOf: () => ({ path: env }) as never },
        scopeOf: scopes.scopeOf,
        sessionsOf: async () => sessions,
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
