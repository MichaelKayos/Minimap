/**
 * Rundlauf mit dem echten MCP-Server „extensions“ (erweiterungen/17, Abnahme 6): Ein Agent legt mit den Werkzeugen
 * eine Beispiel-Erweiterung an, die ein Ereignis abonniert (`ticket.moved` in der Vorlage von 09), prüft und baut sie
 * mit `vite build` aus ihrem Ordner. Der Server läuft im Test im selben Prozess, über stdin und stdout wie bei
 * `claude`. Ohne App sagen Status und Neuladen `app-not-running`; den Weg über das echte Gateway prüft
 * `tests/unit/main/app/extension-tools-gateway.test.ts`.
 */
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { extensionToolsServer as server } from '@tests/support/extension-tools-server'

const template = resolve('packages/extension-api/template')

let root: string
let environment: string
let folder: string

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'minimap-ext-server-')))
  environment = join(root, 'projekt')
  folder = join(environment, '.minimap', 'extensions', 'zaehler')
  mkdirSync(environment, { recursive: true })
})

afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('Werkzeugsatz „extensions“ über stdio (erweiterungen/17)', () => {
  it('nennt genau die acht Werkzeuge mit Eingabe-Schema', async () => {
    const tools = server({})
    const init = await tools.request('initialize', { protocolVersion: '2025-06-18' })
    expect(init['result']).toMatchObject({ serverInfo: { name: 'minimap-extensions' } })
    const { result } = (await tools.request('tools/list')) as {
      result: { tools: { name: string; inputSchema: object }[] }
    }
    expect(result.tools.map(({ name }) => name)).toEqual([
      'scaffold_extension',
      'validate_manifest',
      'build_extension',
      'reload_extension',
      'extension_status',
      'describe_api',
      'list_events',
      'events_since'
    ])
    expect(result.tools[0]?.inputSchema).toMatchObject({ type: 'object', additionalProperties: false })
    await tools.end()
  })

  it('weist ohne Ordner, mit falscher Eingabe und ein unbekanntes Werkzeug mit Grund ab', async () => {
    const tools = server({})
    expect(await tools.call('validate_manifest')).toEqual({ refused: 'refused: no-folder' })
    expect(await tools.call('scaffold_extension', { pfad: '/etc' })).toEqual({ refused: 'refused: invalid-input' })
    expect(await tools.call('trust_extension')).toEqual({ refused: 'refused: unknown-tool' })
    await tools.end()
  })

  it('API v1 als Fläche der Autoren und Ereigniskatalog aus dem Vertrag', async () => {
    const tools = server({ MINIMAP_EXTENSION_FOLDER: folder })
    const api = (await tools.call('describe_api')) as { areas: { area: string; methods: { name: string }[] }[] }
    expect(api.areas.find(({ area }) => area === 'files')?.methods.map(({ name }) => name)).toContain('read')
    expect(JSON.stringify(api)).not.toContain('extension-host.')
    const listed = (await tools.call('list_events')) as {
      events: { extension: string; name: string; payload: object; example: object }[]
      app: string
    }
    const moved = listed.events.find(({ name }) => name === 'ticket.moved')
    expect(moved?.payload).toMatchObject({ type: 'object' })
    expect(moved).toMatchObject({ extension: 'core', example: { from: 'backlog', to: 'in-progress' } })
    expect(listed.events.find(({ name }) => name === 'git.head-moved')?.extension).toBe('git')
    expect(listed.app).toBe('not-granted')
    expect(await tools.call('events_since', { cursor: 'b1:1' })).toEqual({ refused: 'refused: not-granted' })
    await tools.end()
  })

  it('ein Agent legt eine Erweiterung an, die ein Ereignis abonniert, prüft und baut sie', async () => {
    const tools = server({
      MINIMAP_EXTENSION_FOLDER: folder,
      MINIMAP_EXTENSION_TEMPLATE: template,
      MINIMAP_EXTENSION_GRANT: join(root, 'fehlt.json')
    })
    const scaffolded = (await tools.call('scaffold_extension', { name: 'Zähler' })) as { id: string; files: string[] }
    expect(scaffolded.id).toBe('zaehler')
    expect(scaffolded.files).toEqual(expect.arrayContaining(['extension.json', 'src/main.ts', 'vite.config.ts']))
    expect(await tools.call('scaffold_extension')).toEqual({ refused: 'refused: exists' })
    expect(JSON.parse(readFileSync(join(folder, 'extension.json'), 'utf8'))).toMatchObject({
      id: 'zaehler',
      name: 'Zähler'
    })
    expect(await tools.call('validate_manifest')).toMatchObject({ valid: true, id: 'zaehler' })

    expect(await tools.call('build_extension')).toEqual({ refused: 'refused: dependencies-missing' })
    // Statt `npm install` im Ordner: die Pakete von Minimap, darunter vite.
    symlinkSync(resolve('node_modules'), join(folder, 'node_modules'), 'junction')
    expect(await tools.call('build_extension')).toMatchObject({ built: ['dist/renderer.js', 'dist/main.js'] })
    const bundle = readFileSync(join(folder, 'dist', 'main.js'), 'utf8')
    expect(bundle).toMatch(/events\.on\(['"]ticket\.moved['"]/)
    expect(bundle).toMatch(/from ['"]@minimap\/extension-api['"]/)

    expect(await tools.call('extension_status')).toEqual({ refused: 'refused: app-not-running' })
    expect(await tools.call('reload_extension')).toEqual({ refused: 'refused: app-not-running' })
    await tools.end()
  }, 60_000)

  it('zeigt die Stellen eines ungültigen Manifests als Pfade', async () => {
    const tools = server({ MINIMAP_EXTENSION_FOLDER: folder, MINIMAP_EXTENSION_TEMPLATE: template })
    await tools.call('scaffold_extension')
    const path = join(folder, 'extension.json')
    const manifest = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
    writeFileSync(path, JSON.stringify({ ...manifest, events: { gezaehlt: { title: 'fehlt' } } }))
    expect(await tools.call('validate_manifest')).toEqual({
      refused: `refused: invalid-manifest\n${JSON.stringify({ issues: ['events.gezaehlt.title'] })}`
    })
    writeFileSync(path, JSON.stringify({ ...manifest, provides: [] }))
    expect(await tools.call('validate_manifest')).toEqual({
      refused: `refused: invalid-manifest\n${JSON.stringify({ issues: ['provides'] })}`
    })
    await tools.end()
  })
})
