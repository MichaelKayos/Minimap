/**
 * Einstellungen, die Rechte tragen (app-rahmen/119, E88, E133), an den Definitionen aus
 * `fixtures/app-settings/rights-definitions.json`: Schicht und Adapter zusammen, mit Dateien im Profil und im Projekt.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import fixture from '@fixtures/app-settings/rights-definitions.json'
import type { Caller } from '@src/shared/agent-api/caller'
import { absolutePath } from '@src/shared/brands'
import type { SettingDefinitions } from '@src/shared/setting-definitions/definition'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonSettingValues } from '@src/main/adapters/app-data/setting-values'
import { createSettingsLayer } from '@src/main/settings/layer'
import { memoryFiles } from '@tests/fakes/memory-files'

const folder = absolutePath('/projekt')
const owner = { caller: { kind: 'owner' }, folder } as const

const definitions = Object.fromEntries(
  fixture.good.map(({ key, definition }) => [key, definition])
) as SettingDefinitions

const FILES = { app: 'setting-values.json', folder: 'folder-settings.json' } as const
type Case = (typeof fixture.good)[number]
const fileOf = ({ definition }: Case) => FILES[definition.scope as keyof typeof FILES]

/** Der Inhalt der Datei im Profil, in der `value` für den Fall steht. */
const stored = (one: Case, value: unknown) =>
  JSON.stringify(one.definition.scope === 'app' ? { [one.key]: value } : { [folder]: { [one.key]: value } })

function setUp(
  profileFiles: Record<string, string> = {},
  projectFiles: Record<string, string> = {},
  used = definitions
) {
  const profile = mkdtempSync(join(tmpdir(), 'minimap-setting-rights-'))
  onTestFinished(() => rmSync(profile, { recursive: true, force: true }))
  for (const [name, text] of Object.entries(profileFiles)) writeFileSync(join(profile, name), text)
  const files = memoryFiles(projectFiles)
  const reads = vi.spyOn(files, 'readText')
  const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
  const publish = vi.fn()
  const layer = createSettingsLayer({
    definitions: used,
    store: jsonSettingValues(
      createAppData((name) => join(profile, name), log),
      files,
      'posix'
    ),
    events: { publish, on: () => () => {} },
    log
  })
  const text = (name: string) => readFileSync(join(profile, name), 'utf8')
  return { layer, files, reads, publish, text }
}

describe.each(fixture.good)('$form mit Rechten', (one) => {
  const { key, definition, chosen, damaged, inProject } = one

  it('gilt mit der Vorgabe, bis der Nutzer wählt, und dann mit seiner Wahl', async () => {
    const { layer } = setUp()
    expect(await layer.get(key, folder)).toEqual({ value: definition.default, source: 'default' })
    expect(await layer.set(key, chosen, owner)).toEqual({ value: chosen })
    expect(await layer.get(key, folder)).toEqual({ value: chosen, source: 'stored' })
  })

  // Als Objekt, weil `it.each` eine Liste sonst auf die Argumente verteilt.
  const cases = (damaged as unknown[]).map((value) => ({ value }))
  it.each(cases)('gilt beschädigt ($value) mit dem strengsten Wert, nicht mit der Vorgabe', async ({ value }) => {
    const { layer } = setUp({ [fileOf(one)]: stored(one, value) })
    expect(definition.strictest).not.toEqual(definition.default)
    expect(await layer.get(key, folder)).toEqual({ value: definition.strictest, source: 'strictest', invalid: true })
    expect(await layer.set(key, value, owner)).toEqual({ reason: 'invalid' })
  })

  it.each(['{"core.exampleServer": tru', '[]', '{"version":99}'])(
    'gilt mit dem strengsten Wert, wenn die ganze Datei unlesbar ist (%s)',
    async (text) => {
      const { layer } = setUp({ [fileOf(one)]: text })
      expect(await layer.get(key, folder)).toMatchObject({ value: definition.strictest, source: 'strictest' })
    }
  )

  it('meldet die Wahl des Nutzers auch, wenn er den strengsten Wert bestätigt', async () => {
    const { layer, publish } = setUp({ [fileOf(one)]: stored(one, damaged[0]) })
    expect(await layer.set(key, definition.strictest, owner)).toEqual({ value: definition.strictest })
    expect(await layer.get(key, folder)).toEqual({ value: definition.strictest, source: 'stored' })
    expect(publish).toHaveBeenCalledTimes(1)
  })

  const CALLERS: Record<Exclude<Caller['kind'], 'owner'> | 'core', true> = {
    starter: true,
    'minimap-agent': true,
    external: true,
    plugin: true,
    device: true,
    core: true
  }
  it.each(Object.keys(CALLERS) as (keyof typeof CALLERS)[])(
    'nimmt von %s keinen Wert an, auch nicht den strengsten; im Profil steht danach dasselbe',
    async (kind) => {
      const before = stored(one, chosen)
      const { layer, text, publish } = setUp({ [fileOf(one)]: before })
      for (const value of [definition.default, definition.strictest, damaged[0]]) {
        expect(await layer.set(key, value, { caller: { kind }, folder })).toEqual({ reason: 'not-allowed' })
      }
      expect(text(fileOf(one))).toBe(before)
      expect(publish).not.toHaveBeenCalled()
    }
  )

  /** Der Wert unter allen Namen, unter denen das Projekt ihn nennen könnte. */
  const name = key.slice('core.'.length)
  const content = JSON.stringify({ [key]: inProject, [name]: inProject })
  const projectFiles = {
    '.minimap/extension-settings/core.json': content,
    '.minimap/setting-values.json': content,
    '.minimap/folder-settings.json': stored(one, inProject)
  }

  it.each([
    ['', definition],
    // Am Typ vorbei: Eine solche Definition läge ohne das Merkmal im Projekt.
    [', auch ohne das Merkmal „lokal“', { ...definition, scope: 'folder', local: undefined }]
  ])('liest einen Wert unter .minimap/ nie%s', async (_name, used) => {
    const { layer, reads, files } = setUp({}, projectFiles, { [key]: used } as SettingDefinitions)
    const before = files.contents()
    expect(await layer.get(key, folder)).toEqual({ value: definition.default, source: 'default' })
    expect(await layer.set(key, chosen, owner)).toEqual({ value: chosen })
    expect(reads).not.toHaveBeenCalled()
    expect(files.contents()).toEqual(before)
  })
})

it('dieselbe Datei im Projekt wirkt für eine Definition ohne Rechte: Die Gegenprobe', async () => {
  const plain = { kind: 'toggle', scope: 'folder', default: false, title: 'menu.file.autoSave' } as const
  const files = { '.minimap/extension-settings/core.json': '{"exampleServer": true}' }
  const { layer } = setUp({}, files, { 'core.exampleServer': plain })
  expect(await layer.get('core.exampleServer', folder)).toEqual({ value: true, source: 'stored' })
})

it('ein unlesbarer Wert je Ordner trifft nur diesen Ordner', async () => {
  const other = absolutePath('/anderes')
  const { layer } = setUp({ 'folder-settings.json': '{"/projekt": {"core.exampleAccess": 5}}' })
  expect(await layer.get('core.exampleAccess', folder)).toMatchObject({ value: {}, source: 'strictest' })
  expect(await layer.get('core.exampleAccess', other)).toMatchObject({ source: 'default' })
})
