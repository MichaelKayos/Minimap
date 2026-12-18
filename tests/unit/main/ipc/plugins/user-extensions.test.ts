/**
 * Der Lader der Nutzer-Erweiterungen im Hauptprozess (erweiterungen/10, Q16, Q14): liest die Orte mit dem echten
 * Datei-Port aus `fixtures/erweiterungen/orte/` und liefert Renderer-Bündel über das eigene Protokoll, mit den
 * gemeinsamen Bibliotheken vom Host. Aus einem Ordner liefert er bis zur Vertrauensfrage (11) nichts aus.
 */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { extensionUrl } from '@src/shared/extension-api/hosting'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createUserExtensions } from '@src/main/ipc/plugins/user-extensions'
import { fakeAppData } from '@tests/fakes/app-data'

const places = resolve('fixtures/erweiterungen/orte')
const folder = absolutePath(resolve(places, 'ordner'))

const loader = (appVersion = '0.1.0') =>
  createUserExtensions({
    files: environmentFiles,
    userFolder: absolutePath(resolve(places, 'nutzerdaten')),
    appVersion,
    reserved: ['inbox', 'canvas'],
    data: fakeAppData()
  })

const text = (body: Uint8Array | undefined) => new TextDecoder().decode(body)

describe('Orte und Vorrang (erweiterungen/10, Q16)', () => {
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
      data: fakeAppData()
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
