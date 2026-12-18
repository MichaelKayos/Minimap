// Aufnahmen eines Bereichs (design-studio/14): PNG in Gerätepixeln mit Generation,
// Viewport und Maßstab, lokal in den App-Daten. Der Ausschnitt deckt sich mit dem
// grünen Block der Prüfseite (`fixtures/design-studio/capture/page.html`), sichtbar
// über CDP wie eingefroren aus dem Bild, bei Zoom 1 und 1,5 der App. Die Skalierung
// des Bildschirms setzt MINIMAP_E2E_SCALE (1 oder 1.5); ohne sie gilt 1.
// Bestanden: Größe = Bereich × Maßstab ± 2 Pixel, mindestens 90 % grüne Pixel.
import { readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { expect, inPage, page, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { closeProject, openProject, projectFolder } from '../support/project-window.mjs'
import { registerSources } from '../support/source-fixtures.mjs'

const fixture = join(import.meta.dirname, '..', '..', '..', 'fixtures', 'design-studio', 'capture', 'page.html')
const GREEN = /** @type {[number, number, number]} */ ([0, 160, 0])
const block = { x: 100, y: 80, width: 200, height: 100 }

const api = (name, input) => inPage(([name, input]) => window.minimap.browser[name](input), [name, input])
let origin = ''
let server
let generation = 3_000_000
let tabCount = 0

async function openShown(rect) {
  const tabId = `cp-tab-${++tabCount}`
  const opened = await api('openTab', { tabId, source: { kind: 'url', origin, route: '/' } })
  expect(opened).toHaveProperty('documentEpoch')
  await api('reportBounds', { tabId, generation: ++generation, rect })
  await waitUntil(async () => (await host.browser.run(origin, 'document.readyState')) === 'complete', {
    timeoutMsg: 'Die Prüfseite lud nicht fertig.'
  })
  return { tabId, documentEpoch: opened.documentEpoch }
}

/** Prüft eine Aufnahme gegen die Passmarke. */
async function passes(taken, scale) {
  expect(taken, JSON.stringify(taken)).toHaveProperty('captureId')
  expect(taken.scale).toBeCloseTo(scale, 1)
  expect(Math.abs(taken.size.width - block.width * scale)).toBeLessThanOrEqual(2)
  expect(Math.abs(taken.size.height - block.height * scale)).toBeLessThanOrEqual(2)
  const pixels = await host.browser.capturedPixels(taken.captureId, GREEN)
  expect(pixels).not.toBeNull()
  expect(pixels?.width).toBe(taken.size.width)
  expect(pixels?.share ?? 0).toBeGreaterThanOrEqual(0.9)
}

test.describe('Aufnahmen in Gerätepixeln (design-studio/14)', () => {
  test.beforeAll(async () => {
    const body = await readFile(fixture, 'utf8')
    server = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      response.end(body)
    })
    await new Promise((done) => server.listen(0, '127.0.0.1', () => done(undefined)))
    const address = server.address()
    origin = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`
    await registerSources(projectFolder, [{ kind: 'url', origin, route: '/' }], { first: 401 })
    await openProject()
  })
  test.afterAll(async () => {
    await closeProject()
    await rm(join(projectFolder, '.minimap'), { recursive: true, force: true })
    server?.closeAllConnections()
    server?.close()
  })
  test.afterEach(async () => {
    await openProject()
    for (let index = 1; index <= tabCount; index++)
      await api('closeTab', { tabId: `cp-tab-${index}` }).catch(() => undefined)
    await host.browser.zoom(page(), 1)
    await waitUntil(async () => (await host.browser.guests()).length === 0, { timeoutMsg: 'Ein Gast blieb übrig.' })
  })

  for (const zoom of [1, 1.5]) {
    test(`deckt sich bei Zoom ${zoom} sichtbar und eingefroren mit dem Bereich`, async () => {
      await host.browser.zoom(page(), zoom)
      const screen = await host.browser.scaleFactor(page())
      test.info().annotations.push({ type: 'Skalierung', description: String(screen) })
      const { tabId, documentEpoch } = await openShown({ x: 40, y: 60, width: 500, height: 400 })
      // Der Gast hat keinen eigenen Zoom: Die View ist Rechteck × Zoom in DIP, die Seite sieht
      // die Skalierung des Bildschirms als Gerätepixelverhältnis.
      const scale = Number(await host.browser.run(origin, 'devicePixelRatio'))
      expect(scale).toBeCloseTo(screen, 1)
      await passes(await api('capture', { tabId, documentEpoch, rect: block }), scale)

      const frozen = await api('freeze', { tabId })
      await api('hide', { tabId, frozenId: frozen.frozenId })
      await passes(await api('capture', { tabId, documentEpoch, rect: block }), scale)
      await api('thaw', { tabId })
    })
  }

  test('rechnet nach dem Rollen in Dokumentkoordinaten; verborgen ohne Bild ergibt hidden', async () => {
    const { tabId, documentEpoch } = await openShown({ x: 40, y: 60, width: 500, height: 400 })
    await host.browser.run(origin, 'scrollTo(0, 820); 1')
    const scale = Number(await host.browser.run(origin, 'devicePixelRatio'))
    await passes(await api('capture', { tabId, documentEpoch, rect: block }), scale)
    await api('reportBounds', { tabId, generation: ++generation, shown: false })
    expect(await api('capture', { tabId, documentEpoch, rect: block })).toEqual({ reason: 'hidden' })
  })
})
