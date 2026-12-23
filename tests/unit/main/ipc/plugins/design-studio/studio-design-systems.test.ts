import { jsonStudio } from '@src/main/adapters/app-data/studio-profile'
import { cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { TOKENS_HEADER, tokenBlockHeader } from '@src/shared/studio/design-tokens'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { routeStudioDesignSystems } from '@src/main/ipc/plugins/design-studio/studio-design-systems'
import { routeStudio } from '@src/main/ipc/plugins/design-studio/studio'
import { createAssignmentChanges } from '@src/main/studio'
import { DESIGN_SYSTEMS_RULE } from '@src/main/studio/design-systems-watch'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { APP_FILES } from '@src/main/ports/app-data'
import { ruleKeeps } from '@src/main/ports/file-watcher'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { studioDesignSystems } from '@src/shared/contract/studio-design-systems'
import { studio } from '@src/shared/contract/studio'
import { designSystemPrototype } from '@src/shared/studio/design-system-link'
import type { DesignSystemsSnapshot } from '@src/shared/studio/design-systems-model'
import { prototypeText } from '@src/shared/studio/prototype-file'
import type { Session, SessionStatus } from '@src/shared/session'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeFileWatcher, type FakeFileWatcher } from '@tests/fakes/file-watcher'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import { routeHarness } from '@tests/support/route-harness'

const fixtures = join(__dirname, '../../../../../../fixtures/design-systems')
const settled = { timeout: 4_000, interval: 20 }
const valid = 'ds-01m9ka00000000000a'
const second = 'ds-01m9ka00000000000b'
const folder = join('.minimap', 'studio', 'design-systems')

describe('Route der Designsysteme (design-systems/03)', () => {
  let directory: string
  let env: AbsolutePath
  let watcher: FakeFileWatcher
  const page = fakePage(1)

  /** Was `claude agents` über die Sessions sagt. */
  let listed: Record<string, SessionStatus> = {}
  /** Die Bereiche der Verbindungen des letzten `setUp`: Ein Fenster schließt mit `endScopeOf`. */
  let scopes: ReturnType<typeof createConnectionScopes>

  /** Die Zuordnung Prototyp → Session in den App-Daten und die Sessions der Umgebung. */
  function setUp(assigned: Record<string, string> = {}, sessions: Session[] = [], files = environmentFiles) {
    scopes = createConnectionScopes(vi.fn())
    const { appData } = memoryAppData({ [APP_FILES.studio]: { [env]: assigned } })
    const shared = {
      files,
      watcher,
      studioProfile: jsonStudio(appData),
      registry: { environmentOf: () => ({ path: env }) as never },
      scopeOf: scopes.scopeOf,
      log: { error: vi.fn() },
      sessionsOf: async () => sessions,
      assignmentChanges: createAssignmentChanges()
    }
    return routeHarness<Page>((router) => {
      routeStudio(router, shared)
      routeStudioDesignSystems(router, {
        ...shared,
        sessions: {
          listedNow: async (id) => (listed[id] ? { status: listed[id] } : undefined),
          listedAfresh: async (id) => (listed[id] ? { status: listed[id] } : undefined)
        },
        terminals: { isChanging: () => false },
        handoffs: { pending: () => false },
        dialog: { chooseFile: vi.fn(async () => null) },
        pollMs: 10
      })
    })
  }

  /** Legt die Datei des Designsystems unter `prototypes/` an (D9). */
  async function putRecord(prototype: string, designSystem: string): Promise<void> {
    const fields = { id: prototype, name: 'Marke', createdAt: '2026-12-18T09:00:00Z' }
    const text = prototypeText(designSystemPrototype(fields, designSystem))!
    await mkdir(join(env, '.minimap', 'studio', 'prototypes'), { recursive: true })
    await writeFile(join(env, '.minimap', 'studio', 'prototypes', `${prototype}.json`), text)
  }

  const snapshots = (): DesignSystemsSnapshot[] =>
    page.send.mock.calls
      .filter(([channel]) => channel === studioDesignSystems.snapshot.channel)
      .map(([, value]) => value as DesignSystemsSnapshot)
  const last = () => snapshots().at(-1)
  const tokensOf = (id: string) => readFile(join(env, folder, id, 'tokens.css'), 'utf8')
  const designOf = (id: string) => join(env, folder, id, 'DESIGN.md')

  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-design-systems-route-')))
    env = absolutePath(join(directory, 'projekt'))
    await cp(join(fixtures, 'valid'), env, { recursive: true })
    watcher = fakeFileWatcher()
    listed = {}
    page.send.mockClear()
  })

  afterEach(async () => {
    // Das Fenster schließt: Ein Lesen, das noch läuft, meldet nichts mehr an die Seite des nächsten Tests.
    scopes?.endScopeOf(page)
    await rm(directory, { recursive: true, force: true })
  })

  it('meldet den Stand beim Zeigen und erzeugt die tokens.css', async () => {
    const route = setUp()
    await route.call(studioDesignSystems.show, undefined, page)
    await vi.waitFor(() => expect(last()?.systems).toHaveLength(2), settled)
    expect(last()).toMatchObject({
      default: valid,
      systems: [
        { id: valid, name: 'Kundenportal', hasPreview: true },
        { id: second, name: 'Marketing', hasPreview: false }
      ],
      unset: []
    })
    expect(await tokensOf(second)).toContain('  --ds-color-brand: #e4572e;\n')
  })

  it('erzeugt die tokens.css neu, wenn sich DESIGN.md von außen ändert; das eigene Schreiben meldet nichts Neues', async () => {
    const route = setUp()
    await route.call(studioDesignSystems.show, undefined, page)
    await vi.waitFor(() => expect(last()?.systems).toHaveLength(2), settled)
    const studio = watcher.at(join(env, '.minimap', 'studio'))!
    expect(studio.rule).toBe(DESIGN_SYSTEMS_RULE)

    const earlier = last()?.systems[1]?.guidanceHash
    expect(earlier).toEqual(expect.any(String))
    const changed = '---\nname: Marketing\ncolors:\n  brand: "#00aa55"\n  accent: "#000000"\n---\n'
    await writeFile(designOf(second), changed)
    studio.touch(join('design-systems', second, 'DESIGN.md'))
    await vi.waitFor(async () => expect(await tokensOf(second)).toContain('--ds-color-brand: #00aa55;'), settled)
    // Erst wenn der neue Stand gemeldet ist, zählt, was danach noch käme. Am Hash, nicht an der Größe:
    // Die alte DESIGN.md ist genauso lang, die Größe passte schon zum alten Stand.
    await vi.waitFor(() => expect(last()?.systems[1]?.guidanceHash).not.toBe(earlier), settled)

    const count = snapshots().length
    // Der Wächter meldet die eigene tokens.css; gelesen wird derselbe Stand, nicht gemeldet, nicht geschrieben.
    const before = await tokensOf(second)
    studio.touch(join('design-systems', second, 'tokens.css'))
    await route.call(studioDesignSystems.show, undefined, page)
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(snapshots()).toHaveLength(count)
    expect(await tokensOf(second)).toBe(before)
  })

  it('meldet „Tokens ungültig“ und lässt die letzte gute tokens.css stehen', async () => {
    const route = setUp()
    await route.call(studioDesignSystems.show, undefined, page)
    await vi.waitFor(() => expect(last()?.systems).toHaveLength(2), settled)
    const good = await tokensOf(second)
    await writeFile(designOf(second), '---\nname: Marketing\ncolors:\n  brand: "#fff; }"\n---\n')
    watcher.at(join(env, '.minimap', 'studio'))!.touch(join('design-systems', second, 'DESIGN.md'))
    await vi.waitFor(() => expect(last()?.systems[1]).toMatchObject({ invalid: 'invalid-tokens' }), settled)
    expect(await tokensOf(second)).toBe(good)
  })

  it('setzt den Standard gegen den gelesenen Stand und meldet ihn; ein alter Stand ergibt changed', async () => {
    const route = setUp()
    await route.call(studioDesignSystems.show, undefined, page)
    await vi.waitFor(() => expect(last()?.settingsVersion).toBeTruthy(), settled)
    const version = last()!.settingsVersion
    const set = await route.call(studioDesignSystems.setDefault, { id: second, version }, page)
    expect(set).toMatchObject({ ok: true })
    expect(last()?.default).toBe(second)
    expect(await route.call(studioDesignSystems.setDefault, { id: valid, version }, page)).toEqual({
      reason: 'changed'
    })
    expect(last()?.default).toBe(second)
  })

  it('beobachtet die verknüpfte DESIGN.md an ihrem Ort und die im Worktree der Session (Session aus der Datei des Designsystems, D9)', async () => {
    await rm(env, { recursive: true })
    await cp(join(fixtures, 'linked'), env, { recursive: true })
    const worktree = absolutePath(join(directory, 'wt', 'marke-neu'))
    await cp(join(fixtures, 'linked'), worktree, { recursive: true })
    const record = 'pr-01m9kc0000000000aa'
    await putRecord(record, 'ds-01m9kc00000000000a')
    const session: Session = { id: sid('s-marke'), cwd: worktree, worktree, lastActivity: 0, archived: false }
    const route = setUp({ [record]: 's-marke' }, [session])
    await route.call(studioDesignSystems.show, undefined, page)
    await vi.waitFor(() => expect(last()?.systems).toHaveLength(3), settled)
    expect(last()?.systems[0]).not.toHaveProperty('worktree')
    expect(last()?.unset).toEqual([{ path: 'DESIGN.md', name: 'Wurzel' }])

    await writeFile(join(worktree, 'brand', 'DESIGN.md'), '---\nname: Marke\ncolors:\n  brand: "#123456"\n---\n')
    watcher.at(join(worktree, 'brand', 'DESIGN.md'))!.touch()
    await vi.waitFor(() => expect(last()?.systems[0]).toMatchObject({ worktree: 'marke-neu' }), settled)
    const tokens = await tokensOf('ds-01m9kc00000000000a')
    expect(tokens).toContain('--ds-color-brand: #0b5fff;')

    await writeFile(join(env, 'brand', 'DESIGN.md'), '---\nname: Marke\ncolors:\n  brand: "#123456"\n---\n')
    watcher.at(join(env, 'brand', 'DESIGN.md'))!.touch()
    await vi.waitFor(() => expect(last()?.systems[0]).not.toHaveProperty('worktree'), settled)
    expect(await tokensOf('ds-01m9kc00000000000a')).toContain('--ds-color-brand: #123456;')
  })

  it('liest nach dem Zuordnen einer Session gleich neu und beobachtet deren Worktree (D22)', async () => {
    await rm(env, { recursive: true })
    await cp(join(fixtures, 'linked'), env, { recursive: true })
    const worktree = absolutePath(join(directory, 'wt', 'marke-neu'))
    await cp(join(fixtures, 'linked'), worktree, { recursive: true })
    await writeFile(join(worktree, 'brand', 'DESIGN.md'), '---\nname: Marke\ncolors:\n  brand: "#123456"\n---\n')
    const record = 'pr-01m9kc0000000000aa'
    await putRecord(record, 'ds-01m9kc00000000000a')
    const session: Session = { id: sid('s-marke'), cwd: worktree, worktree, lastActivity: 0, archived: false }
    const route = setUp({}, [session])
    await route.call(studioDesignSystems.show, undefined, page)
    await vi.waitFor(() => expect(last()?.systems).toHaveLength(3), settled)
    expect(last()?.systems[0]).not.toHaveProperty('worktree')

    expect(await route.call(studio.assign, { id: record, session: sid('s-marke') }, page)).toEqual({ ok: true })
    await vi.waitFor(() => expect(last()?.systems[0]).toMatchObject({ worktree: 'marke-neu' }), settled)
    expect(watcher.at(join(worktree, 'brand', 'DESIGN.md'))).toBeDefined()
  })

  it('Token-Block: verknüpfter Prototyp mit laufender Session wartet, bei *frei* geschrieben (design-systems/08)', async () => {
    const prototype = 'pr-01m9ka0000000000pp'
    const fields = { id: prototype, name: 'Kundenliste', createdAt: '2026-12-18T09:00:00Z' }
    const linked = { ...fields, source: { kind: 'file' as const, path: 'proto/liste.html' } }
    await mkdir(join(env, '.minimap', 'studio', 'prototypes'), { recursive: true })
    await writeFile(
      join(env, '.minimap', 'studio', 'prototypes', `${prototype}.json`),
      prototypeText({ ...linked, designSystem: { id: second, guidanceHash: null } })!
    )
    await mkdir(join(env, 'proto'))
    const html = '<html>\n<head>\n<title>Liste</title>\n</head>\n<body></body>\n</html>\n'
    await writeFile(join(env, 'proto', 'liste.html'), html)
    const session: Session = { id: sid('s-liste'), cwd: env, lastActivity: 0, archived: false }
    listed = { 's-liste': 'running' }
    const route = setUp({ [prototype]: 's-liste' }, [session])
    await route.call(studioDesignSystems.show, undefined, page)
    await vi.waitFor(() => expect(last()?.tokensWaiting).toEqual([prototype]), settled)
    expect(await readFile(join(env, 'proto', 'liste.html'), 'utf8')).toBe(html)

    listed = { 's-liste': 'free' }
    await vi.waitFor(() => expect(last()?.tokensWaiting).toEqual([]), settled)
    const written = await readFile(join(env, 'proto', 'liste.html'), 'utf8')
    const own = (await tokensOf(second)).replace(TOKENS_HEADER, tokenBlockHeader(second))
    expect(written).toContain(`<style data-design-system="${second}">\n${own}</style>\n</head>`)
    expect(written.replace(/<style[\s\S]*<\/style>\n/u, '')).toBe(html)
  })

  it('schließt das Fenster während des Lesens, schreibt das Lesen keine tokens.css mehr', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    let reached = false
    const files: typeof environmentFiles = {
      ...environmentFiles,
      readText: async (...args: Parameters<typeof environmentFiles.readText>) => {
        if (!reached && String(args[1]).endsWith(`${second}/DESIGN.md`)) {
          reached = true
          await gate
        }
        return environmentFiles.readText(...args)
      }
    }
    const route = setUp({}, [], files)
    await route.call(studioDesignSystems.show, undefined, page)
    await vi.waitFor(() => expect(reached).toBe(true), settled)
    scopes.endScopeOf(page)
    release()
    await new Promise((resolve) => setTimeout(resolve, 300))
    await expect(tokensOf(second)).rejects.toThrow()
    await expect(tokensOf(valid)).rejects.toThrow()
  })

  it('ein wartender Token-Block einer Umgebung, die kein Fenster mehr zeigt, wird nicht mehr nachgesehen', async () => {
    const prototype = 'pr-01m9ka0000000000pp'
    const fields = { id: prototype, name: 'Kundenliste', createdAt: '2026-12-18T09:00:00Z' }
    const linked = { ...fields, source: { kind: 'file' as const, path: 'proto/liste.html' } }
    await mkdir(join(env, '.minimap', 'studio', 'prototypes'), { recursive: true })
    await writeFile(
      join(env, '.minimap', 'studio', 'prototypes', `${prototype}.json`),
      prototypeText({ ...linked, designSystem: { id: second, guidanceHash: null } })!
    )
    await mkdir(join(env, 'proto'))
    const html = '<html>\n<head>\n</head>\n</html>\n'
    await writeFile(join(env, 'proto', 'liste.html'), html)
    const session: Session = { id: sid('s-liste'), cwd: env, lastActivity: 0, archived: false }
    listed = { 's-liste': 'running' }
    const route = setUp({ [prototype]: 's-liste' }, [session])
    await route.call(studioDesignSystems.show, undefined, page)
    await vi.waitFor(() => expect(last()?.tokensWaiting).toEqual([prototype]), settled)
    scopes.endScopeOf(page)
    listed = { 's-liste': 'free' }
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(await readFile(join(env, 'proto', 'liste.html'), 'utf8')).toBe(html)
  })

  it('„Wählen …“: Verknüpfung ohne Hash, Token-Block gleich ersetzt; „Keins“ lässt den Block stehen (design-systems/09, D28)', async () => {
    const prototype = 'pr-01m9ka0000000000pq'
    const entry = join(env, '.minimap', 'studio', 'prototypes', `${prototype}.json`)
    const fields = { id: prototype, name: 'Rechnungen', createdAt: '2026-12-18T09:00:00Z' }
    await mkdir(join(env, '.minimap', 'studio', 'prototypes'), { recursive: true })
    await writeFile(entry, prototypeText({ ...fields, source: { kind: 'file', path: 'proto/rechnung.html' } })!)
    await mkdir(join(env, 'proto'))
    const html = '<html>\n<head>\n</head>\n<body></body>\n</html>\n'
    await writeFile(join(env, 'proto', 'rechnung.html'), html)
    const route = setUp()
    const version = async () => {
      const read = await environmentFiles.readText(env, `.minimap/studio/prototypes/${prototype}.json` as never)
      return 'reason' in read ? '' : read.version
    }
    const holds = (text: string) =>
      readFile(join(env, 'proto', 'rechnung.html'), 'utf8').then((now) => now.includes(text))

    const chosen = await route.call(
      studioDesignSystems.choose,
      { prototype, version: await version(), designSystem: valid },
      page
    )
    expect(chosen).toMatchObject({ ok: true })
    expect(JSON.parse(await readFile(entry, 'utf8')).design_system).toEqual({ id: valid, guidance_hash: null })
    expect(await holds(`<style data-design-system="${valid}">`)).toBe(true)

    await route.call(studioDesignSystems.choose, { prototype, version: await version(), designSystem: second }, page)
    expect(await holds(`<style data-design-system="${second}">`)).toBe(true)
    expect(await holds(`data-design-system="${valid}"`)).toBe(false)

    await route.call(studioDesignSystems.choose, { prototype, version: await version(), designSystem: null }, page)
    expect(JSON.parse(await readFile(entry, 'utf8'))).not.toHaveProperty('design_system')
    expect(await holds(`<style data-design-system="${second}">`)).toBe(true)
  })

  it('beobachtet unter .minimap/studio nur die Dateien der Designsysteme und der Prototypen', () => {
    const keeps = (path: string) => ruleKeeps(DESIGN_SYSTEMS_RULE, path.split('/'))
    expect(keeps(`design-systems/${valid}/DESIGN.md`)).toBe(true)
    expect(keeps(`design-systems/${valid}/tokens.css`)).toBe(true)
    expect(keeps('design-systems.json')).toBe(true)
    expect(keeps('prototypes/pr-01m9ka00000000000a.json')).toBe(true)
    expect(keeps('notes/an-01m9ka00000000000a.json')).toBe(false)
    expect(keeps(`design-systems/${valid}/notizen.txt`)).toBe(false)
  })
})
