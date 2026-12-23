import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
/**
 * Der Autoren-Weg als Ganzes (erweiterungen/13, Abnahme 3, Research A-15): Was eine Session aus der Vorlage „Neue
 * Erweiterung“ mit den Werkzeugen tut – Gerüst, Bau, Neubau – läuft im Entwicklungsordner ohne Vertrauensfrage: Der
 * Lader nennt sie bereit, das Protokoll liefert ihr Renderer-Bündel, der Erweiterungs-Host bekommt ihren Haupt-Teil.
 * Nach einem Neubau gilt der neue Code, ohne Neustart und ohne neue Frage. Ohne Entwicklermodus fragt der Ordner wie
 * jeder andere. Statt `npm install` die Pakete von Minimap.
 */
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { extensionUrl } from '@src/shared/extension-api/hosting'
import { pathPlatformFor } from '@src/shared/path-containment'
import { build, scaffold } from '@src/main/adapters/extension-tools/offline'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createCapabilities } from '@src/main/ipc/plugins/capabilities'
import { createExtensionDevelopment } from '@src/main/ipc/plugins/extension-development/development'
import { exemptOf } from '@src/main/ipc/plugins/trust-exemption'
import { createUserExtensions } from '@src/main/ipc/plugins/user-extensions'
import { memoryAppData } from '@tests/fakes/app-data'

const template = resolve('packages/extension-api/template')
let root: string
let environment: AbsolutePath
let folder: string

beforeAll(async () => {
  root = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-autoren-')))
  environment = absolutePath(join(root, 'kosten'))
  folder = join(environment, '.minimap', 'extensions', 'kosten')
  mkdirSync(join(root, 'nutzerdaten'), { recursive: true })
  mkdirSync(folder, { recursive: true })
  expect(await scaffold(folder, template, 'Kosten')).toMatchObject({ ok: true })
  symlinkSync(resolve('node_modules'), join(folder, 'node_modules'), 'junction')
  expect(await build(folder)).toMatchObject({ ok: true })
}, 120_000)

afterAll(() => rmSync(root, { recursive: true, force: true }))

async function loader(on: boolean) {
  const { appData } = memoryAppData()
  const development = createExtensionDevelopment({
    data: jsonExtensions(appData, { error: () => {} }),
    files: environmentFiles,
    userFolder: absolutePath(join(root, 'nutzerdaten')),
    platform: pathPlatformFor(process.platform)
  })
  // Nach dem Gerüst wählt der Nutzer den Ordner der neuen Erweiterung als Entwicklungsordner.
  expect(await development.choose(folder)).toEqual({ folder })
  // Die Erweiterungs-Entwicklung an heißt Entwicklermodus an (erweiterungen/32): ihr Anbieter im Register.
  const capabilities = createCapabilities(() => ['extension-development'])
  if (on)
    capabilities.add('extension-development', 'trust-exemption', {
      covers: ({ id, environment }) => ({ value: development.coversExtension(id, environment) }),
      folder: () => ({ value: development.folder() })
    })
  return createUserExtensions({
    files: environmentFiles,
    userFolder: absolutePath(join(root, 'nutzerdaten')),
    appVersion: '0.1.0',
    reserved: [],
    data: jsonExtensions(appData, { error: () => {} }),
    exempt: exemptOf(capabilities, { error: () => undefined })
  })
}

describe('Autoren-Weg mit Vorlage und Entwicklermodus (erweiterungen/13)', () => {
  it('gebaut läuft sie im Entwicklungsordner: bereit, Bündel ausgeliefert, Haupt-Teil für den Host', async () => {
    const extensions = await loader(true)
    const listed = (await extensions.list(environment)).find(({ id }) => id === 'kosten')
    expect(listed).toMatchObject({ state: { kind: 'ready' }, development: true })
    const served = await extensions.respond(extensionUrl('kosten', 'dist/renderer.js', listed?.scope))
    expect(served.status).toBe(200)
    expect(new TextDecoder().decode(served.body)).toContain('minimap-extension://host/')
    const [main] = await extensions.mainParts()
    expect(main).toMatchObject({ id: 'kosten', key: `kosten.${listed?.scope}` })
    expect(main?.code).toMatch(/events\.on\(['"]ticket\.moved['"]/)
  })

  it('nach einem Neubau gilt der neue Code ohne neue Frage', async () => {
    const extensions = await loader(true)
    await extensions.list(environment)
    const source = join(folder, 'src', 'main.ts')
    writeFileSync(source, readFileSync(source, 'utf8').replace("'ticket.moved'", "'ticket.created'"))
    expect(await build(folder)).toMatchObject({ ok: true })
    const listed = (await extensions.list(environment)).find(({ id }) => id === 'kosten')
    expect(listed?.state).toEqual({ kind: 'ready' })
    expect((await extensions.mainParts())[0]?.code).toMatch(/events\.on\(['"]ticket\.created['"]/)
  }, 60_000)

  it('ohne Entwicklermodus fragt der Ordner wie jeder andere', async () => {
    const listed = (await (await loader(false)).list(environment)).find(({ id }) => id === 'kosten')
    expect(listed?.state).toEqual({ kind: 'untrusted' })
  })
})
