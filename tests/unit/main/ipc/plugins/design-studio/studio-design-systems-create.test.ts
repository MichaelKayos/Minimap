import { jsonStudio } from '@src/main/adapters/app-data/studio-profile'
import { cp, mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { createAssignmentChanges } from '@src/main/studio'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { routeStudioDesignSystems } from '@src/main/ipc/plugins/design-studio/studio-design-systems'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { DialogHost } from '@src/main/ports/host-dialog'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { studioDesignSystems } from '@src/shared/contract/studio-design-systems'
import { readPrototypeText } from '@src/shared/studio/prototype-file'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const fixtures = join(__dirname, '../../../../../../fixtures/design-systems')
const kundenportal = 'ds-01m9ka00000000000a'
const marketing = 'ds-01m9ka00000000000b'
const fresh = { id: 'ds-01m9kz00000000000a', record: 'pr-01m9kz00000000000a' }
const folder = join('.minimap', 'studio', 'design-systems')

describe('Designsysteme anlegen, importieren, duplizieren, verknüpfen (design-systems/06)', () => {
  let directory: string
  let env: AbsolutePath
  const page = fakePage(1)
  const chooseFile = vi.fn<DialogHost['chooseFile']>(async () => null)

  let scopes: ReturnType<typeof createConnectionScopes>

  function setUp(files: EnvironmentFiles = environmentFiles) {
    scopes = createConnectionScopes(vi.fn())
    const { appData } = memoryAppData({})
    return routeHarness<Page>((router) =>
      routeStudioDesignSystems(router, {
        files,
        watcher: fakeFileWatcher(),
        studioProfile: jsonStudio(appData),
        registry: { environmentOf: () => ({ path: env }) as never },
        scopeOf: scopes.scopeOf,
        log: { error: vi.fn() },
        sessionsOf: async () => [],
        assignmentChanges: createAssignmentChanges(),
        sessions: { listedNow: async () => undefined, listedAfresh: async () => undefined },
        terminals: { isChanging: () => false },
        handoffs: { pending: () => false },
        dialog: { chooseFile },
        now: () => new Date('2026-12-18T10:00:00.000Z'),
        pollMs: 10
      })
    )
  }

  /** Das Anlegen von `name` scheitert mit vollem Laufwerk; alles andere geht. */
  const failingAt = (name: string): EnvironmentFiles => ({
    ...environmentFiles,
    createExclusive: async (...args) =>
      args[1].endsWith(name) ? { reason: 'no-space' } : environmentFiles.createExclusive(...args)
  })
  const recordPath = () => join(env, '.minimap', 'studio', 'prototypes', `${fresh.record}.json`)
  const gone = (path: string) =>
    readdir(path).then(
      () => false,
      () => true
    )

  const inFolder = (...parts: string[]) => join(env, folder, fresh.id, ...parts)
  const filesOf = async () => (await readdir(inFolder())).sort()
  async function recordOf() {
    const text = await readFile(join(env, '.minimap', 'studio', 'prototypes', `${fresh.record}.json`), 'utf8')
    const read = readPrototypeText(text)
    return 'reason' in read || read.kind !== 'ok' ? undefined : read.prototype
  }

  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-design-systems-create-')))
    env = absolutePath(join(directory, 'projekt'))
    await cp(join(fixtures, 'valid'), env, { recursive: true })
    chooseFile.mockReset()
    chooseFile.mockResolvedValue(null)
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('legt für die Session einen leeren Ordner und die Datei des Designsystems an; ein zweites Mal exists', async () => {
    const route = setUp()
    const input = { ...fresh, name: 'Abendmodus' }
    expect(await route.call(studioDesignSystems.create, input, page)).toEqual({ ok: true })
    expect(await filesOf()).toEqual([])
    expect(await recordOf()).toEqual({
      id: fresh.record,
      name: 'Abendmodus',
      createdAt: '2026-12-18T10:00:00.000Z',
      source: { kind: 'file', path: `.minimap/studio/design-systems/${fresh.id}/preview.html` },
      prototypeKind: 'design-system',
      designSystem: { id: fresh.id, guidanceHash: null }
    })
    expect(await route.call(studioDesignSystems.create, input, page)).toEqual({ reason: 'exists' })
  })

  it('importiert eine DESIGN.md des Projekts als Kopie; ein anderer Name steht danach im Frontmatter', async () => {
    const root = '---\n# Marke\nname: Wurzel\ncolors:\n  base: "#111419" # dunkel\n---\n\nText.\n'
    await writeFile(join(env, 'DESIGN.md'), root)
    const route = setUp()
    const input = { ...fresh, name: 'Wurzel', source: { project: 'DESIGN.md' } }
    expect(await route.call(studioDesignSystems.import, input, page)).toEqual({ ok: true })
    expect(await readFile(inFolder('DESIGN.md'), 'utf8')).toBe(root)
    expect(await recordOf()).toMatchObject({ name: 'Wurzel', prototypeKind: 'design-system' })
    // Derselbe Dialog noch einmal: ein Ordner, `exists`.
    expect(await route.call(studioDesignSystems.import, { ...input, name: 'Neu' }, page)).toEqual({
      reason: 'exists'
    })
    expect(await readFile(inFolder('DESIGN.md'), 'utf8')).toBe(root)

    const other = { id: 'ds-01m9kz00000000000b', record: 'pr-01m9kz00000000000b' }
    await route.call(studioDesignSystems.import, { ...other, name: 'Abend', source: { project: 'DESIGN.md' } }, page)
    const renamed = await readFile(join(env, folder, other.id, 'DESIGN.md'), 'utf8')
    expect(renamed).toBe(root.replace('name: Wurzel', 'name: Abend'))
  })

  it('importiert eine Datei aus der Dateiwahl nur, wenn die Wahl dieses Fensters sie geliefert hat', async () => {
    const outside = join(directory, 'marke.md')
    await writeFile(outside, '---\nname: Außen\ncolors:\n  a: "#000"\n---\n')
    const route = setUp()
    const input = { ...fresh, name: 'Außen', source: { chosen: outside } }
    expect(await route.call(studioDesignSystems.import, input, page)).toEqual({ reason: 'outside' })
    await expect(readdir(inFolder())).rejects.toThrow()

    chooseFile.mockResolvedValueOnce(absolutePath(outside))
    expect(await route.call(studioDesignSystems.chooseFile, undefined, page)).toEqual({ path: outside, name: 'Außen' })
    expect(chooseFile).toHaveBeenCalledWith(page, { name: 'DESIGN.md', extensions: ['md'] })
    expect(await route.call(studioDesignSystems.import, input, fakePage(2))).toEqual({ reason: 'outside' })
    expect(await route.call(studioDesignSystems.import, input, page)).toEqual({ ok: true })
    expect(await filesOf()).toEqual(['DESIGN.md'])
  })

  it('vergisst die Dateiwahl mit dem Fenster: Nach dem Neuladen gilt die alte Wahl nicht mehr', async () => {
    const outside = join(directory, 'marke.md')
    await writeFile(outside, '---\nname: Außen\ncolors:\n  a: "#000"\n---\n')
    const route = setUp()
    const input = { ...fresh, name: 'Außen', source: { chosen: outside } }
    chooseFile.mockResolvedValueOnce(absolutePath(outside))
    await route.call(studioDesignSystems.chooseFile, undefined, page)
    scopes.endScopeOf(page, 'reload')
    expect(await route.call(studioDesignSystems.import, input, page)).toEqual({ reason: 'outside' })
  })

  it('meldet bei der Dateiwahl Abbruch und eine Datei, die sich nicht als Text liest', async () => {
    const route = setUp()
    expect(await route.call(studioDesignSystems.chooseFile, undefined, page)).toEqual({ reason: 'cancelled' })
    const binary = join(directory, 'bild.md')
    await writeFile(binary, Buffer.from([0, 1, 2, 3]))
    chooseFile.mockResolvedValueOnce(absolutePath(binary))
    expect(await route.call(studioDesignSystems.chooseFile, undefined, page)).toEqual({ reason: 'unreadable' })
    chooseFile.mockResolvedValueOnce(absolutePath(join(directory, 'fehlt.md')))
    expect(await route.call(studioDesignSystems.chooseFile, undefined, page)).toEqual({ reason: 'unreadable' })
  })

  it('dupliziert DESIGN.md mit neuem Namen und die Musterseite, ohne tokens.css', async () => {
    const route = setUp()
    const input = { ...fresh, name: 'Kundenportal (Kopie)', from: kundenportal }
    expect(await route.call(studioDesignSystems.duplicate, input, page)).toEqual({ ok: true })
    const original = await readFile(join(env, folder, kundenportal, 'DESIGN.md'), 'utf8')
    expect(await readFile(inFolder('DESIGN.md'), 'utf8')).toBe(
      original.replace('name: Kundenportal\n', 'name: Kundenportal (Kopie)\n')
    )
    expect(await readFile(inFolder('preview.html'), 'utf8')).toBe(
      await readFile(join(env, folder, kundenportal, 'preview.html'), 'utf8')
    )
    expect(await filesOf()).toEqual(['DESIGN.md', 'preview.html'])
    expect(await recordOf()).toMatchObject({ name: 'Kundenportal (Kopie)' })
  })

  it('dupliziert ohne Musterseite nur DESIGN.md; ein Ordner ohne DESIGN.md ergibt missing', async () => {
    const route = setUp()
    expect(await route.call(studioDesignSystems.duplicate, { ...fresh, name: 'M2', from: marketing }, page)).toEqual({
      ok: true
    })
    expect(await filesOf()).toEqual(['DESIGN.md'])
    const other = { id: 'ds-01m9kz00000000000b', record: 'pr-01m9kz00000000000b' }
    const gone = { ...other, name: 'X', from: 'ds-01m9ka00000000000z' }
    expect(await route.call(studioDesignSystems.duplicate, gone, page)).toEqual({ reason: 'missing' })
  })

  it('„Am Ort verknüpfen“ schreibt nur den Verweis; die Datei muss es im Projekt geben', async () => {
    await writeFile(join(env, 'DESIGN.md'), '---\nname: Wurzel\ncolors:\n  a: "#000"\n---\n')
    const route = setUp()
    const input = { ...fresh, name: 'Wurzel', path: 'DESIGN.md' }
    expect(await route.call(studioDesignSystems.link, input, page)).toEqual({ ok: true })
    expect(await filesOf()).toEqual(['link.json'])
    expect(JSON.parse(await readFile(inFolder('link.json'), 'utf8'))).toEqual({ schema_version: 1, path: 'DESIGN.md' })
    expect(await readFile(join(env, 'DESIGN.md'), 'utf8')).toContain('name: Wurzel')

    const other = { id: 'ds-01m9kz00000000000b', record: 'pr-01m9kz00000000000b' }
    expect(await route.call(studioDesignSystems.link, { ...other, name: 'X', path: 'docs/DESIGN.md' }, page)).toEqual({
      reason: 'missing'
    })
    await expect(readdir(join(env, folder, other.id))).rejects.toThrow()
  })

  it('scheitert ein späteres Schreiben, bleibt nichts: weder Ordner noch Dateien noch Datei des Designsystems (F9)', async () => {
    const input = { ...fresh, name: 'Kundenportal (Kopie)', from: kundenportal }
    expect(await setUp(failingAt('preview.html')).call(studioDesignSystems.duplicate, input, page)).toEqual({
      reason: 'no-space'
    })
    expect(await gone(inFolder())).toBe(true)
    const record = failingAt(`${fresh.record}.json`)
    expect(await setUp(record).call(studioDesignSystems.duplicate, input, page)).toEqual({ reason: 'no-space' })
    expect(await gone(inFolder())).toBe(true)
    expect(await setUp(record).call(studioDesignSystems.create, { ...fresh, name: 'A' }, page)).toEqual({
      reason: 'no-space'
    })
    expect(await gone(inFolder())).toBe(true)
    await expect(readFile(recordPath())).rejects.toThrow()
  })

  it('räumt nach einem Fehlschlag nur weg, was dieser Aufruf anlegte: ein vorhandener Ordner bleibt', async () => {
    await mkdir(inFolder(), { recursive: true })
    await writeFile(inFolder('DESIGN.md'), '---\nname: Agent\n---\n')
    const route = setUp(failingAt(`${fresh.record}.json`))
    expect(await route.call(studioDesignSystems.create, { ...fresh, name: 'A' }, page)).toEqual({ reason: 'no-space' })
    expect(await filesOf()).toEqual(['DESIGN.md'])
  })
})
