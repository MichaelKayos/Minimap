// Viewports des Studios (design-studio/12): Die Layoutgröße eines Presets kommt über
// CDP-Emulation in den Gast (`placementOf` in guest-geometry.ts). Die Fälle rufen den
// Vertrag `browser.*` aus der Seite wie die Gastfläche (Rechteck plus `layout`) und
// lesen im Gast `innerWidth` und das Media-Query-Paar bei 600 px aus
// `fixtures/design-studio/viewport/media-query.html`. Gäste laden nur im Fenster einer
// Umgebung und nur registrierte Dev-Herkünfte (design-studio/11): Beide Server sind als
// Prototypen der Umgebung „Polarstern“ registriert. Jeder Fall schließt seine Tabs.
import { readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { expect, inPage, page, pause, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { closeProject, openProject, projectFolder } from '../support/project-window.mjs'
import { registerSources } from '../support/source-fixtures.mjs'

const fixture = join(import.meta.dirname, '..', '..', '..', 'fixtures', 'design-studio', 'viewport', 'media-query.html')

/** Ein Dev-Server auf 127.0.0.1, der die Prüfseite unter jeder Route ausliefert. */
async function devServer(body) {
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    response.end(body)
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', () => done(undefined)))
  const address = server.address()
  return { server, origin: `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}` }
}

let a = ''
let b = ''
const servers = []
let generation = 1_000_000
let tabCount = 0

const api = (name, input) => inPage(([name, input]) => window.minimap.browser[name](input), [name, input])
const sourceOf = (url) => {
  const parsed = new URL(url)
  return { kind: 'url', origin: parsed.origin, route: `${parsed.pathname}${parsed.search}${parsed.hash}` }
}
/** Wie die Gastfläche: das Rechteck des Rahmens und die Layoutgröße des Presets. */
const show = (tabId, rect, layout) =>
  api('reportBounds', { tabId, generation: ++generation, rect, ...(layout && { layout }) })
const nextTab = () => `vp-${++tabCount}`

/** Was der Gast unter `url` sieht: Breite, Höhe, Media Query und der Text aus `::after`. */
const seen = (url) =>
  host.browser.run(
    url,
    `JSON.stringify({ width: innerWidth, height: innerHeight, narrow: matchMedia('(max-width: 600px)').matches, after: getComputedStyle(document.body, '::after').content })`
  )
/** Wartet, bis der Gast `expected` sieht; sonst nennt der Fehler, was er zuletzt sah. */
async function sees(url, expected, message) {
  let last
  await waitUntil(
    async () => {
      last = await seen(url)
      return last === JSON.stringify(expected)
    },
    { timeoutMsg: message }
  ).catch(() => undefined)
  expect(JSON.parse(typeof last === 'string' ? last : '{}'), message).toEqual(expected)
}
const bounds = async (url) => JSON.parse((await host.browser.act(url, 'bounds')) || 'null')

async function openShown(url, rect, layout) {
  const tabId = nextTab()
  const opened = await api('openTab', { tabId, source: sourceOf(url) })
  expect(opened).toHaveProperty('documentEpoch')
  await show(tabId, rect, layout)
  await waitUntil(async () => (await host.browser.run(url, 'document.readyState')) === 'complete', {
    timeoutMsg: `Der Gast unter ${url} lud nicht fertig.`
  })
  await waitUntil(async () => (await bounds(url)) !== null, {
    timeoutMsg: `Der Gast unter ${url} hängt nicht am Fenster.`
  })
  return tabId
}

/** Eine magentafarbene Fläche der App unter dem Rahmen: sichtbar bleibt sie nur, wo die View sie nicht deckt. */
const paintSurface = (rect) =>
  inPage((rect) => {
    const surface = document.createElement('div')
    surface.id = 'e2e-viewport-flaeche'
    Object.assign(surface.style, {
      position: 'fixed',
      left: `${rect.x}px`,
      top: `${rect.y}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      background: '#ff00ff',
      zIndex: '99999'
    })
    document.body.append(surface)
  }, rect)
const removeSurface = () => inPage(() => document.getElementById('e2e-viewport-flaeche')?.remove())

test.describe('Viewports: Layoutbreite über CDP-Emulation (design-studio/12)', () => {
  test.beforeAll(async () => {
    const body = await readFile(fixture, 'utf8')
    const first = await devServer(body)
    const second = await devServer(body)
    servers.push(first.server, second.server)
    a = first.origin
    b = second.origin
    await registerSources(
      projectFolder,
      [
        { kind: 'url', origin: a, route: '/' },
        { kind: 'url', origin: b, route: '/' }
      ],
      { first: 201 }
    )
    await openProject()
  })
  test.afterAll(async () => {
    await closeProject()
    await rm(join(projectFolder, '.minimap'), { recursive: true, force: true })
    for (const server of servers) {
      server.closeAllConnections()
      server.close()
    }
  })
  test.afterEach(async () => {
    await openProject()
    await removeSurface()
    for (let index = 1; index <= tabCount; index++)
      await api('closeTab', { tabId: `vp-${index}` }).catch(() => undefined)
    await host.browser.zoom(page(), 1)
    await waitUntil(async () => (await host.browser.guests()).length === 0, { timeoutMsg: 'Ein Gast blieb übrig.' })
  })

  test('innerWidth ist die gewählte Breite; die Media Query bei 600 px schaltet bei 390 und zurück bei 1245, auch nach Neuladen und Herkunftswechsel', async () => {
    const mobile = { width: 390, height: 844 }
    const tabId = await openShown(`${a}/`, { x: 40, y: 60, width: 390, height: 844 }, mobile)
    await sees(a, { width: 390, height: 844, narrow: true, after: '"mobile"' }, 'Mobil 390 schaltet nicht')

    // 1245 ist breiter als die Fläche: verkleinert, die Seite sieht trotzdem 1245.
    const wide = { width: 1245, height: 800 }
    await show(tabId, { x: 40, y: 60, width: 498, height: 320 }, wide)
    await sees(a, { width: 1245, height: 800, narrow: false, after: '"desktop"' }, 'Zurück bei 1245 schaltet nicht')
    await show(tabId, { x: 40, y: 60, width: 390, height: 844 }, mobile)
    await sees(a, { width: 390, height: 844, narrow: true, after: '"mobile"' }, 'Wieder 390 schaltet nicht')

    expect(await api('navigate', { tabId, action: { kind: 'reload' } })).toHaveProperty('documentEpoch')
    await sees(a, { width: 390, height: 844, narrow: true, after: '"mobile"' }, 'Nach dem Neuladen fehlt die Emulation')
    expect(await api('navigate', { tabId, action: { kind: 'load', source: sourceOf(`${b}/anders`) } })).toHaveProperty(
      'documentEpoch'
    )
    await sees(b, { width: 390, height: 844, narrow: true, after: '"mobile"' }, 'Nach dem Herkunftswechsel fehlt sie')

    // Eigene Größe an den Grenzen; „An Fläche anpassen“ hebt die Emulation auf: Die Seite folgt der View.
    await show(tabId, { x: 40, y: 60, width: 320, height: 320 }, { width: 320, height: 320 })
    await sees(b, { width: 320, height: 320, narrow: true, after: '"mobile"' }, 'Eigene Größe 320 × 320')
    await show(tabId, { x: 40, y: 60, width: 640, height: 480 }, { width: 1920, height: 1440 })
    await sees(b, { width: 1920, height: 1440, narrow: false, after: '"desktop"' }, 'Eigene Größe 1920 × 1440')
    await show(tabId, { x: 40, y: 60, width: 700, height: 400 })
    await sees(b, { width: 700, height: 400, narrow: false, after: '"desktop"' }, '„An Fläche anpassen“')
  })

  test('verkleinert ein Preset breiter als die Fläche: Die View hat die Größe des Rahmens, ihr Bild zeigt die ganze Layoutbreite', async () => {
    // testarchitektur/22: Unter Linux (xvfb) fehlt der Streifen im Bild; nachts prüfen macOS und Windows.
    test.fixme(process.platform === 'linux', 'testarchitektur/22: Bildaufnahme der View unter xvfb')
    const rect = { x: 40, y: 60, width: 576, height: 360 }
    const desktop = { width: 1440, height: 900 }
    await openShown(`${a}/`, rect, desktop)
    await sees(a, { width: 1440, height: 900, narrow: false, after: '"desktop"' }, 'Desktop verkleinert')
    expect(await bounds(a)).toEqual(rect)
    const scale = await host.browser.scaleFactor(page())
    test.info().annotations.push({ type: 'Skalierung', description: String(scale) })
    // Die Kante rechts außen (20 CSS-Pixel der Seite) erscheint mit Maßstab 0,4 als 8 DIP breiter Streifen.
    await host.browser.run(a, 'document.body.classList.add("edge")')
    await pause(300)
    const expected = 8 * 360 * scale * scale
    let stripe = -1
    await waitUntil(
      async () => {
        stripe = await host.browser.magentaPixels(page())
        return stripe >= expected * 0.8 && stripe <= expected * 1.2
      },
      { timeoutMsg: `Streifen der rechten Kante: ${stripe} Pixel statt etwa ${expected}` }
    )
  })

  // Die Pixelprüfung gilt für Windows (Spike 03); macOS misst Ticket 22. `@nur-windows`: siehe playwright.config.mjs.
  test(
    'ohne Verkleinerung ist die View in DIP so breit wie innerWidth, ohne unbedeckte Pixel (Windows)',
    { tag: '@nur-windows' },
    async () => {
      const rect = { x: 40, y: 60, width: 400, height: 320 }
      await paintSurface(rect)
      await openShown(`${a}/`, rect, { width: 400, height: 320 })
      await sees(a, { width: 400, height: 320, narrow: true, after: '"mobile"' }, 'Eigene Größe 400 × 320')
      const view = await bounds(a)
      expect(view).toEqual(rect)
      expect(await host.browser.run(a, 'innerWidth')).toBe(view.width)
      const scale = await host.browser.scaleFactor(page())
      test.info().annotations.push({ type: 'Skalierung', description: String(scale) })
      await pause(300)
      expect(await host.browser.magentaPixels(page())).toBe(0)
    }
  )
})
