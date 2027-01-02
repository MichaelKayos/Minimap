import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
/**
 * Der Lader der Nutzer-Erweiterungen im Hauptprozess (erweiterungen/10, Q16, Q14): liest die Orte mit dem echten
 * Datei-Port aus `fixtures/erweiterungen/orte/` und liefert Renderer-Bündel über das eigene Protokoll, mit den
 * gemeinsamen Bibliotheken vom Host. Aus einem Ordner liefert er bis zur Vertrauensfrage (11) nichts aus.
 */
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { extensionUrl } from '@src/shared/extension-api/hosting'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createUserExtensions } from '@src/main/ipc/plugins/user-extensions'
import { fakeAppData, memoryAppData } from '@tests/fakes/app-data'
import { trustedUserData, userTrust } from '@tests/unit/main/ipc/plugins/trusted-user-data'

const places = resolve('fixtures/erweiterungen/orte')
const folder = absolutePath(resolve(places, 'ordner'))

/** Den Erweiterungen der Nutzerdaten ist vertraut; die Frage danach prüft `user-data-trust.test.ts` (erweiterungen/97). */
let trusted: Awaited<ReturnType<typeof userTrust>>
beforeAll(async () => {
  trusted = await userTrust(absolutePath(resolve(places, 'nutzerdaten')))
})

const loader = (appVersion = '0.1.0') =>
  createUserExtensions({
    files: environmentFiles,
    userFolder: absolutePath(resolve(places, 'nutzerdaten')),
    appVersion,
    reserved: ['inbox', 'canvas'],
    data: jsonExtensions(memoryAppData(trusted).appData, { error: () => {} })
  })

const text = (body: Uint8Array | undefined) => new TextDecoder().decode(body)

describe('Orte und Vorrang (erweiterungen/10, Q16)', () => {
  // `core.<name>` sind die Einstellungen des Kerns: Eine Erweiterung dieses Namens läse und setzte sie (erweiterungen/52).
  it('eine Erweiterung namens `core` ist reserviert', async () => {
    const manifest = { id: 'core', name: 'X', version: '1.0.0', minAppVersion: '0.1.0', messages: { en: {} } }
    const extensions = createUserExtensions({
      files: {
        list: async () => [{ name: 'core', kind: 'folder' }] as never,
        readText: async () => ({ text: JSON.stringify(manifest), version: '1' }) as never,
        readBytes: async () => ({ reason: 'missing' })
      },
      userFolder: absolutePath('/nutzerdaten'),
      appVersion: '0.1.0',
      reserved: [],
      data: jsonExtensions(memoryAppData().appData, { error: () => {} })
    })
    const state = { kind: 'failed', reason: 'reserved-id' }
    expect(await extensions.list(absolutePath('/repo'))).toMatchObject([{ id: 'core', place: 'user', state }])
  })

  it('die Lesesicht für CLI und MCP registriert keine Instanz und meldet keine Änderung', async () => {
    const extensions = loader()
    let count = 0
    const stop = extensions.onChanged(() => count++)
    const listed = await extensions.list(folder, { inspect: true })
    expect(listed.find((one) => one.id === 'doppelt')?.state.kind).toBe('ready')
    expect(extensions.keyOf('doppelt', folder)).toBeUndefined()
    expect(extensions.readyManifests()).toEqual([])
    expect(count).toBe(0)
    stop()
  })

  it('liest Nutzerdaten und Ordner: Vorrang des Nutzers, reservierte IDs, Gründe als Wort', async () => {
    const listed = await loader().list(folder)
    expect(listed.map(({ id, place, state }) => ({ id, place, state }))).toEqual([
      { id: 'doppelt', place: 'user', state: { kind: 'ready' } },
      { id: 'falscher-name', place: 'user', state: { kind: 'failed', reason: 'invalid-manifest' } },
      { id: 'inbox', place: 'user', state: { kind: 'failed', reason: 'reserved-id' } },
      { id: 'kaputt', place: 'user', state: { kind: 'failed', reason: 'invalid-manifest' } },
      { id: 'ohne-manifest', place: 'user', state: { kind: 'failed', reason: 'invalid-manifest' } },
      { id: 'zaehler', place: 'user', state: { kind: 'ready' } },
      { id: 'zu-neu', place: 'user', state: { kind: 'failed', reason: 'incompatible-version' } },
      { id: 'nur-im-ordner', place: 'folder', state: { kind: 'untrusted' } }
    ])
    expect(listed.find(({ id }) => id === 'doppelt')?.manifest?.name).toBe('Doppelt (Nutzer)')
  })

  it('ohne Ordner nur die Nutzerdaten; ohne Ordner der Nutzerdaten keine', async () => {
    expect((await loader().list()).every(({ place }) => place === 'user')).toBe(true)
    const none = createUserExtensions({
      files: environmentFiles,
      userFolder: absolutePath(resolve(places, 'gibt-es-nicht')),
      appVersion: '0.1.0',
      reserved: [],
      data: jsonExtensions(fakeAppData(), { error: () => {} })
    })
    expect(await none.list(absolutePath(resolve(places, 'gibt-es-auch-nicht')))).toEqual([])
  })
})

describe('Protokoll minimap-extension (erweiterungen/10, Q14)', () => {
  it('liefert das Renderer-Bündel einer bereiten Erweiterung, mit vue und API vom Host', async () => {
    const extensions = loader()
    await extensions.list(folder)
    const served = await extensions.respond(extensionUrl('zaehler', 'dist/renderer.js'))
    expect(served.status).toBe(200)
    expect(served.headers).toMatchObject({ 'Content-Type': 'text/javascript', 'Access-Control-Allow-Origin': '*' })
    expect(text(served.body)).toContain('from "minimap-extension://host/vue.js"')
    expect(text(served.body)).toContain('from "minimap-extension://host/extension-api.js"')
  })

  it('die gemeinsamen Module unter host', async () => {
    const served = await loader().respond('minimap-extension://host/vue.js')
    expect(served.status).toBe(200)
    expect(text(served.body)).toContain('export const {')
  })

  it('nichts aus dem Ordner (Vertrauen fehlt), von fehlgeschlagenen, unbekannten oder vor dem Lesen', async () => {
    const extensions = loader()
    expect((await extensions.respond(extensionUrl('zaehler', 'dist/renderer.js'))).status).toBe(404)
    await extensions.list(folder)
    for (const url of [
      extensionUrl('nur-im-ordner', 'dist/renderer.js'),
      extensionUrl('zu-neu', 'extension.json'),
      extensionUrl('fremd', 'dist/renderer.js'),
      extensionUrl('zaehler', 'dist/fehlt.js'),
      'app://minimap/index.html'
    ])
      expect((await extensions.respond(url)).status, url).toBe(404)
  })

  it('zu neu, wenn die App älter ist als minAppVersion; das Bündel bleibt dann zu', async () => {
    const extensions = loader('0.0.9')
    const listed = await extensions.list()
    expect(listed.find(({ id }) => id === 'zaehler')?.state).toEqual({ kind: 'failed', reason: 'incompatible-version' })
    expect((await extensions.respond(extensionUrl('zaehler', 'dist/renderer.js'))).status).toBe(404)
  })
})

describe('Folge der bereiten Manifeste (erweiterungen/35)', () => {
  /** Eine Erweiterung mit Manifest und Renderer-Bündel unter `folder/<id>`. */
  async function extension(folder: string, id: string) {
    const manifest = { id, name: id, version: '1.0.0', minAppVersion: '0.1.0', renderer: 'dist/renderer.js' }
    await mkdir(join(folder, id, 'dist'), { recursive: true })
    await writeFile(join(folder, id, 'extension.json'), JSON.stringify({ ...manifest, messages: { en: {} } }))
    await writeFile(join(folder, id, 'dist', 'renderer.js'), 'export default {}')
  }

  it('Nutzerdaten zuerst, dann der Ordner in der Folge der Liste, auch wenn eine spätere Lesung zuerst fertig wird', async () => {
    const temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-folge-')))
    try {
      const environment = absolutePath(join(temp, 'projekt'))
      await extension(join(temp, 'nutzerdaten'), 'nutzer')
      for (const id of ['aa', 'bb']) await extension(join(environment, '.minimap', 'extensions'), id)
      // Die Lesung des Inhalts von aa wartet, bis die von bb fertig ist: `served` füllt sich in umgekehrter Folge.
      let gated = false
      let release = () => {}
      const gate = new Promise<void>((done) => (release = done))
      const list: typeof environmentFiles.list = async (root, entry, options) => {
        const path = String(entry)
        if (gated && options?.stamps && /extensions\/aa$/.test(path)) await gate
        const listed = await environmentFiles.list(root, entry, options)
        if (gated && options?.stamps && /extensions\/bb$/.test(path)) setTimeout(release, 10)
        return listed
      }
      const extensions = createUserExtensions({
        files: { ...environmentFiles, list },
        userFolder: absolutePath(join(temp, 'nutzerdaten')),
        appVersion: '0.1.0',
        reserved: [],
        data: jsonExtensions((await trustedUserData(absolutePath(join(temp, 'nutzerdaten')))).appData, {
          error: () => {}
        })
      })
      const asked = await extensions.list(environment)
      const hashes = Object.fromEntries(asked.flatMap(({ id, hash }) => (hash ? [[id, hash]] : [])))
      expect(extensions.trust(environment, hashes)).toEqual({ saved: true })
      gated = true
      const listed = await extensions.list(environment)
      const ready = listed.filter(({ state }) => state.kind === 'ready').map(({ id }) => id)
      expect(ready).toEqual(['nutzer', 'aa', 'bb'])
      expect(extensions.readyManifests().map(({ id }) => id)).toEqual(ready)
    } finally {
      await rm(temp, { recursive: true, force: true })
    }
  })
})
