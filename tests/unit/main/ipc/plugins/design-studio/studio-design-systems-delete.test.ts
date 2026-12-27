import { jsonStudio } from '@src/main/adapters/app-data/studio-profile'
import { cp, mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { createAssignmentChanges } from '@src/main/studio'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { routeStudioDesignSystems } from '@src/main/ipc/plugins/design-studio/studio-design-systems'
import { deleteDesignSystem } from '@src/main/studio/design-systems-delete'
import { readDesignSystems, writeTokens } from '@src/main/studio/design-systems-read'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { APP_FILES } from '@src/main/ports/app-data'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { studioDesignSystems } from '@src/shared/contract/studio-design-systems'
import { designSystemPrototype } from '@src/shared/studio/design-system-link'
import { prototypeText, type DesignSystemLink } from '@src/shared/studio/prototype-file'
import type { Session } from '@src/shared/session'
import { contentIn, memoryAppData } from '@tests/fakes/app-data'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const fixtures = join(__dirname, '../../../../../../fixtures/design-systems')
const portal = 'ds-01m9ka00000000000a'
const marketing = 'ds-01m9ka00000000000b'
const linkedSystem = 'ds-01m9ka00000000000c'
const record = 'pr-01m9ka0000000000ds'
const first = 'pr-01m9ka0000000000p1'
const second = 'pr-01m9ka0000000000p2'
const other = 'pr-01m9ka0000000000p3'
const folder = join('.minimap', 'studio', 'design-systems')
const prototypes = join('.minimap', 'studio', 'prototypes')
const html = '<html>\n<head>\n</head>\n<body></body>\n</html>\n'

describe('Designsystem löschen mit Umhängen (design-systems/12, D15, D28, D34)', () => {
  let directory: string
  let env: AbsolutePath
  const page = fakePage(1)
  const sessionsOf = vi.fn(async (): Promise<Session[]> => [])

  function setUp(assigned: Record<string, string> = {}) {
    const scopes = createConnectionScopes(vi.fn())
    const memory = memoryAppData({ [APP_FILES.studio]: { [env]: assigned } })
    const route = routeHarness<Page>((router) =>
      routeStudioDesignSystems(router, {
        files: environmentFiles,
        watcher: fakeFileWatcher(),
        studioProfile: jsonStudio(memory.appData),
        registry: { environmentOf: () => ({ path: env }) as never },
        scopeOf: scopes.scopeOf,
        log: { error: vi.fn() },
        sessionsOf,
        assignmentChanges: createAssignmentChanges(),
        sessions: { listedNow: async () => undefined, listedAfresh: async () => undefined },
        terminals: { isChanging: () => false },
        handoffs: { pending: () => false },
        dialog: { chooseFile: vi.fn(async () => null) },
        pollMs: 10
      })
    )
    const assignments = () => (contentIn(memory.appData, APP_FILES.studio) as Record<string, unknown>)[env]
    return { route, assignments }
  }

  const at = (...parts: string[]) => join(env, ...parts)
  const entryOf = (id: string) => at(prototypes, `${id}.json`)

  async function putPrototype(id: string, designSystem?: DesignSystemLink): Promise<void> {
    const fields = { id, name: id.slice(-2), createdAt: '2026-12-18T09:00:00Z' }
    const source = { kind: 'file' as const, path: `proto/${id}.html` }
    await mkdir(at(prototypes), { recursive: true })
    await mkdir(at('proto'), { recursive: true })
    await writeFile(at('proto', `${id}.html`), html)
    await writeFile(entryOf(id), prototypeText({ ...fields, source, ...(designSystem && { designSystem }) })!)
  }

  async function putRecord(designSystem: string): Promise<void> {
    const fields = { id: record, name: 'Marke', createdAt: '2026-12-18T09:00:00Z' }
    await mkdir(at(prototypes), { recursive: true })
    await writeFile(entryOf(record), prototypeText(designSystemPrototype(fields, designSystem))!)
  }

  async function versionOf(id: string): Promise<string> {
    const read = await environmentFiles.readText(env, `.minimap/studio/prototypes/${id}.json` as never)
    return 'reason' in read ? '' : read.version
  }
  const stateOf = async (id: string) => ({ prototype: id, version: await versionOf(id) })
  const linkOf = async (id: string) => JSON.parse(await readFile(entryOf(id), 'utf8')).design_system
  const exists = (path: string) =>
    readFile(path).then(
      () => true,
      () => false
    )

  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-design-systems-delete-')))
    env = absolutePath(join(directory, 'projekt'))
    await cp(join(fixtures, 'valid'), env, { recursive: true })
    await writeFile(at(folder, marketing, 'preview.html'), '<html></html>\n')
    await writeFile(at(folder, marketing, 'tokens.css'), ':root {}\n')
    sessionsOf.mockClear()
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('hängt jeden Prototyp ohne Hash um, ersetzt den Token-Block, entfernt Ordner und Datei; nur die Zuordnung fällt weg', async () => {
    await putPrototype(first, { id: marketing, guidanceHash: 'alt' })
    await putPrototype(second, { id: marketing, guidanceHash: null })
    await putPrototype(other, { id: portal, guidanceHash: 'h' })
    await putRecord(marketing)
    const { route, assignments } = setUp({ [record]: 's-marke', [other]: 's-andere' })
    const input = {
      id: marketing,
      record: await stateOf(record),
      target: portal,
      prototypes: [await stateOf(first), await stateOf(second)]
    }
    expect(await route.call(studioDesignSystems.delete, input, page)).toEqual({ ok: true })

    // D28: umgehängt ohne Hash, also „Designsystem geändert“; der Block folgt gleich dem neuen.
    for (const id of [first, second]) {
      expect(await linkOf(id)).toEqual({ id: portal, guidance_hash: null })
      expect(await readFile(at('proto', `${id}.html`), 'utf8')).toContain(`<style data-design-system="${portal}">`)
    }
    expect(await linkOf(other)).toEqual({ id: portal, guidance_hash: 'h' })
    await expect(readdir(at(folder, marketing))).rejects.toThrow()
    expect(await exists(entryOf(record))).toBe(false)
    // D34: nur die Zuordnung des Designsystems fällt weg; keine Session wird angefasst.
    expect(assignments()).toEqual({ [other]: 's-andere' })
    expect(await exists(at(folder, portal, 'DESIGN.md'))).toBe(true)
  })

  it('„Keins“ löst die Verknüpfung; ohne Datei des Designsystems geht es auch', async () => {
    await putPrototype(first, { id: marketing, guidanceHash: null })
    const { route } = setUp()
    const input = { id: marketing, record: null, target: null, prototypes: [await stateOf(first)] }
    expect(await route.call(studioDesignSystems.delete, input, page)).toEqual({ ok: true })
    expect(await linkOf(first)).toBeUndefined()
    await expect(readdir(at(folder, marketing))).rejects.toThrow()
  })

  it('ein verknüpftes Designsystem: nur der Verweis geht, die DESIGN.md an ihrem Ort bleibt (D13)', async () => {
    const brand = '---\nname: Marke\ncolors:\n  a: "#000"\n---\n'
    await mkdir(at('brand'))
    await writeFile(at('brand', 'DESIGN.md'), brand)
    await mkdir(at(folder, linkedSystem))
    await writeFile(
      at(folder, linkedSystem, 'link.json'),
      '{\n  "schema_version": 1,\n  "path": "brand/DESIGN.md"\n}\n'
    )
    const { route } = setUp()
    const input = { id: linkedSystem, record: null, target: portal, prototypes: [] }
    expect(await route.call(studioDesignSystems.delete, input, page)).toEqual({ ok: true })
    await expect(readdir(at(folder, linkedSystem))).rejects.toThrow()
    expect(await readFile(at('brand', 'DESIGN.md'), 'utf8')).toBe(brand)
  })

  it('liegt noch etwas anderes im Ordner: `changed` vor dem ersten Schreiben, das Designsystem bleibt ganz', async () => {
    await writeFile(at(folder, marketing, 'notizen.txt'), 'eigene Notiz\n')
    await putPrototype(first, { id: marketing, guidanceHash: null })
    await putRecord(marketing)
    const { route } = setUp()
    const input = { id: marketing, record: await stateOf(record), target: portal, prototypes: [await stateOf(first)] }
    expect(await route.call(studioDesignSystems.delete, input, page)).toEqual({ reason: 'changed' })
    expect((await readdir(at(folder, marketing))).sort()).toEqual([
      'DESIGN.md',
      'notizen.txt',
      'preview.html',
      'tokens.css'
    ])
    expect(await linkOf(first)).toEqual({ id: marketing, guidance_hash: null })
    expect(await exists(entryOf(record))).toBe(true)
  })

  it('der Standard ist auch im Hauptprozess nicht löschbar; nichts ändert sich', async () => {
    await putPrototype(first, { id: portal, guidanceHash: 'h' })
    await putRecord(portal)
    const { route, assignments } = setUp({ [record]: 's-marke' })
    const input = { id: portal, record: await stateOf(record), target: marketing, prototypes: [await stateOf(first)] }
    expect(await route.call(studioDesignSystems.delete, input, page)).toEqual({ reason: 'is-default' })
    expect(await linkOf(first)).toEqual({ id: portal, guidance_hash: 'h' })
    expect(await exists(entryOf(record))).toBe(true)
    expect(await readdir(at(folder, portal))).toContain('DESIGN.md')
    expect(assignments()).toEqual({ [record]: 's-marke' })
  })

  it('ein veralteter Stand ändert nichts: fehlender Prototyp in der Liste, fremde Fassung oder falsche Datei', async () => {
    await putPrototype(first, { id: marketing, guidanceHash: null })
    await putPrototype(second, { id: marketing, guidanceHash: null })
    await putRecord(marketing)
    const { route } = setUp()
    const base = { id: marketing, record: await stateOf(record), target: portal }
    const stale = [
      { ...base, prototypes: [await stateOf(first)] },
      { ...base, prototypes: [await stateOf(first), { prototype: second, version: 'alt' }] },
      {
        ...base,
        record: { prototype: record, version: 'alt' },
        prototypes: [await stateOf(first), await stateOf(second)]
      },
      { ...base, record: null, prototypes: [await stateOf(first), await stateOf(second)] },
      { ...base, prototypes: [await stateOf(first), await stateOf(first), await stateOf(second)] }
    ]
    for (const input of stale) {
      expect(await route.call(studioDesignSystems.delete, input, page)).toEqual({ reason: 'changed' })
    }
    expect(await linkOf(first)).toEqual({ id: marketing, guidance_hash: null })
    expect(await exists(at(folder, marketing, 'DESIGN.md'))).toBe(true)
    expect(await exists(entryOf(record))).toBe(true)
  })

  it('ändert sich ein Prototyp mitten im Umhängen: `changed`, Halt; der umgehängte bleibt umgehängt, Ordner und Datei bleiben', async () => {
    await putPrototype(first, { id: marketing, guidanceHash: null })
    await putPrototype(second, { id: marketing, guidanceHash: null })
    await putRecord(marketing)
    const forget = vi.fn()
    const request = {
      id: marketing,
      record: await stateOf(record),
      target: portal,
      prototypes: [await stateOf(first), await stateOf(second)]
    }
    // Zwischen dem ersten und dem zweiten Schreiben schreibt jemand anderes den zweiten.
    const relinked = vi.fn(async (id: string) => {
      if (id === first) await putPrototype(second, { id: marketing, guidanceHash: 'fremd' })
    })
    expect(await deleteDesignSystem(environmentFiles, env, request, { relinked, forget })).toEqual({
      reason: 'changed'
    })
    expect(relinked).toHaveBeenCalledTimes(1)
    expect(await linkOf(first)).toEqual({ id: portal, guidance_hash: null })
    expect(await linkOf(second)).toEqual({ id: marketing, guidance_hash: 'fremd' })
    expect(await exists(at(folder, marketing, 'DESIGN.md'))).toBe(true)
    expect(await exists(entryOf(record))).toBe(true)
    expect(forget).not.toHaveBeenCalled()
  })

  it('nie auf sich selbst und nicht, wenn es den Ordner nicht mehr gibt', async () => {
    const steps = { relinked: vi.fn(async () => {}), forget: vi.fn() }
    const base = { record: null, prototypes: [] }
    expect(
      await deleteDesignSystem(environmentFiles, env, { ...base, id: marketing, target: marketing }, steps)
    ).toEqual({ reason: 'invalid-fields' })
    const gone = 'ds-01m9ka00000000000z'
    expect(await deleteDesignSystem(environmentFiles, env, { ...base, id: gone, target: portal }, steps)).toEqual({
      reason: 'gone'
    })
  })

  /** Hält das erste Entfernen von `name` (Vorgabe: `tokens.css`) bei Marketing an und lässt danach `then` laufen. */
  function racing(then: () => Promise<unknown>, name = 'tokens.css'): EnvironmentFiles {
    let pending = true
    return {
      ...environmentFiles,
      remove: async (...args) => {
        const removed = await environmentFiles.remove(...args)
        if (pending && args[1].endsWith(`${marketing}/${name}`)) {
          pending = false
          await then()
        }
        return removed
      }
    }
  }
  const steps = { relinked: async () => {}, forget: () => {} }
  const request = { id: marketing, record: null, target: portal, prototypes: [] }

  it('ein Leser, der vor dem Löschen las, legt die tokens.css nach dem Entfernen der DESIGN.md nicht wieder an; der Ordner geht', async () => {
    const before = await readDesignSystems({ files: environmentFiles, worktreeOf: async () => undefined }, env)
    expect(before.tokens.map(({ id }) => id)).toContain(marketing)
    let written = -1
    const files = racing(async () => {
      written = await writeTokens(
        environmentFiles,
        env,
        before.tokens.filter(({ id }) => id === marketing)
      )
    }, 'DESIGN.md')
    expect(await deleteDesignSystem(files, env, request, steps)).toEqual({ ok: true })
    expect(written).toBe(0)
    await expect(readdir(at(folder, marketing))).rejects.toThrow()
  })

  it('schrieb ein Leser die tokens.css gerade noch, räumt das Löschen sie mit ab, statt den Ordner zu lassen', async () => {
    const files = racing(() => writeFile(at(folder, marketing, 'tokens.css'), ':root {}\n'))
    expect(await deleteDesignSystem(files, env, request, steps)).toEqual({ ok: true })
    await expect(readdir(at(folder, marketing))).rejects.toThrow()
  })

  it('schreibt ein Agent während des Löschens eine fremde Datei in den Ordner, bleibt sie; `changed`, der Ordner bleibt', async () => {
    await putRecord(marketing)
    const forget = vi.fn()
    const files = racing(() => writeFile(at(folder, marketing, 'notiz.md'), 'vom Agenten\n'), 'preview.html')
    const withRecord = { ...request, record: await stateOf(record) }
    expect(await deleteDesignSystem(files, env, withRecord, { relinked: async () => {}, forget })).toEqual({
      reason: 'changed'
    })
    expect(await readFile(at(folder, marketing, 'notiz.md'), 'utf8')).toBe('vom Agenten\n')
    expect(await exists(entryOf(record))).toBe(true)
    expect(forget).not.toHaveBeenCalled()
  })

  it('ändert ein Agent die DESIGN.md nach dem Prüfen, bleibt sie mit seinem Stand; `changed`', async () => {
    const changed = '---\nname: Marketing neu\n---\n'
    const files = racing(() => writeFile(at(folder, marketing, 'DESIGN.md'), changed))
    expect(await deleteDesignSystem(files, env, request, steps)).toEqual({ reason: 'changed' })
    expect(await readFile(at(folder, marketing, 'DESIGN.md'), 'utf8')).toBe(changed)
  })
})
