// Der View-Adapter des Studios (design-studio/10, Spike 03): echte WebContentsView je
// Tab mit Debugger, gegen zwei lokale Dev-Server auf verschiedenen Ports (zwei
// Herkünfte). Die Fälle rufen den Vertrag `browser.*` aus der Seite wie die
// Oberfläche und sehen über `host.browser` in den Hauptprozess. Seit design-studio/11
// laden Gäste nur im Fenster einer Umgebung und nur registrierte Dev-Herkünfte: Beide
// Server sind als Prototypen der Umgebung „Polarstern“ registriert. Jeder Fall schließt
// seine Tabs wieder: Die Stufe teilt eine App (start.e2e.mjs läuft danach).
import { readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { expect, inPage, page, pause, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { closeProject, openProject, projectFolder, showStartPage } from '../support/project-window.mjs'
import { registerSources } from '../support/source-fixtures.mjs'

const clickdummy = join(import.meta.dirname, '..', '..', '..', 'docs', 'clickdummy.html')

const html = (title, body) =>
  `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>` +
  '<style>html,body{margin:0;height:100%;background:#0c0}</style></head>' +
  `<body>${body}</body></html>`

/** Die Seiten beider Dev-Server; ein Link in der Seite bleibt auf derselben Herkunft (Quellpolicy). */
function pageOf(path) {
  switch (path) {
    case '/':
      return html(
        'Start',
        '<button data-testid="kunde-anlegen" style="position:absolute;left:20px;top:20px;width:200px;height:40px">Kunde anlegen</button>' +
          '<input aria-label="Passwort" value="geheim" style="position:absolute;left:20px;top:100px;width:200px;height:30px">' +
          '<a id="weiter" href="/b" style="position:absolute;left:20px;top:160px">Weiter</a>'
      )
    case '/b':
      return html('Zweite', '<p>B</p>')
    case '/cookie':
      return html('Keks', '<script>document.cookie = "k=1; max-age=3600; path=/"</script>')
    case '/unload':
      return html(
        'Bleiben',
        '<script>addEventListener("beforeunload", (event) => { event.preventDefault(); event.returnValue = "" })</script>'
      )
    default:
      return undefined
  }
}

/** Ein Dev-Server auf 127.0.0.1; `/slow` antwortet erst nach 10 s. */
async function devServer() {
  const server = createServer(async (request, response) => {
    const path = new URL(request.url ?? '/', 'http://x').pathname
    if (path === '/slow') return void setTimeout(() => response.end(html('Langsam', '')), 10_000)
    const body = path === '/clickdummy' ? await readFile(clickdummy, 'utf8') : pageOf(path)
    response.writeHead(body === undefined ? 404 : 200, { 'content-type': 'text/html; charset=utf-8' })
    response.end(body ?? '')
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', () => done(undefined)))
  const address = server.address()
  return { server, origin: `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}` }
}

let a = ''
let b = ''
const servers = []
let generation = 0
let tabCount = 0

/** Der Vertrag `browser.*` aus der aktuellen Seite, wie die Oberfläche ihn ruft. */
const api = (name, input) => inPage(([name, input]) => window.minimap.browser[name](input), [name, input])
const sourceOf = (url) => {
  const parsed = new URL(url)
  return { kind: 'url', origin: parsed.origin, route: `${parsed.pathname}${parsed.search}${parsed.hash}` }
}
const area = { x: 40.3, y: 60.6, width: 300.5, height: 200.3 }
const show = (tabId, rect = area) => api('reportBounds', { tabId, generation: ++generation, rect })
const conceal = (tabId) => api('reportBounds', { tabId, generation: ++generation, shown: false })
const nextTab = () => `e2e-${++tabCount}`

/** Wartet, bis der Gast unter `url` fertig geladen hat. */
const loaded = (url) =>
  waitUntil(async () => (await host.browser.run(url, 'document.readyState')) === 'complete', {
    timeoutMsg: `Der Gast unter ${url} lud nicht fertig.`
  })
const noGuests = () =>
  waitUntil(async () => (await host.browser.guests()).length === 0, { timeoutMsg: 'Ein Gast blieb übrig.' })

/** Öffnet einen Tab, zeigt ihn im Bereich `area` und wartet auf das fertige Dokument. */
async function openShown(url, tabId = nextTab()) {
  const opened = await api('openTab', { tabId, source: sourceOf(url) })
  expect(opened).toHaveProperty('documentEpoch')
  await show(tabId)
  await loaded(url)
  // `report-bounds` ist eine Nachricht ohne Antwort: erst weiter, wenn die View am Fenster hängt.
  await waitUntil(async () => (await host.browser.act(url, 'bounds')) !== '', {
    timeoutMsg: `Der Gast unter ${url} hängt nicht am Fenster.`
  })
  return { tabId, document: { tabId, documentEpoch: opened.documentEpoch } }
}

test.describe('View-Adapter: WebContentsView mit CDP (design-studio/10)', () => {
  test.beforeAll(async () => {
    const first = await devServer()
    const second = await devServer()
    servers.push(first.server, second.server)
    a = first.origin
    b = second.origin
    await registerSources(projectFolder, [
      { kind: 'url', origin: a, route: '/' },
      { kind: 'url', origin: b, route: '/' }
    ])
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
    const tabs = Array.from({ length: tabCount }, (_, index) => `e2e-${index + 1}`)
    for (const tabId of tabs) await api('closeTab', { tabId }).catch(() => undefined)
    await host.browser.zoom(page(), 1)
    await noGuests()
  })

  test('lädt, geht zurück und vor, lädt neu, bricht ab und schließt; der Debugger hängt ab dem ersten Laden', async () => {
    const { tabId } = await openShown(`${a}/`)
    const [guest] = await host.browser.guests()
    expect(guest).toMatchObject({ url: `${a}/`, attached: true })
    const step = (action) => api('navigate', { tabId, action })
    expect(await step({ kind: 'load', source: sourceOf(`${a}/b`) })).toEqual({ documentEpoch: 2 })
    expect(await api('history', { tabId, direction: 'back' })).toEqual({ documentEpoch: 3 })
    expect(await api('history', { tabId, direction: 'forward' })).toEqual({ documentEpoch: 4 })
    expect(await step({ kind: 'reload' })).toEqual({ documentEpoch: 5 })
    // Abbruch: Die langsame Seite kommt nie an, das alte Dokument bleibt.
    const slow = step({ kind: 'load', source: sourceOf(`${a}/slow`) })
    await pause(300)
    expect(await step({ kind: 'stop' })).toEqual({ documentEpoch: 5 })
    expect(await slow).toEqual({ documentEpoch: 5 })
    expect(await host.browser.run(a, 'location.pathname')).toBe('/b')
    await api('closeTab', { tabId })
    await noGuests()
  })

  test('nimmt den Verlauf aus dem Gast und verwirft eine Referenz nach einem Link in der Seite (stale-document)', async () => {
    await inPage(() => {
      window.__snapshots = []
      window.minimap.browser.onSnapshotChanged((value) => window.__snapshots.push(value.guest))
    })
    const { document } = await openShown(`${a}/`)
    const button = await host.browser.hitTest(document, { x: 60, y: 35 })
    expect(button).toMatchObject({ backendNodeId: expect.any(Number) })
    expect(await host.browser.describe(button)).toMatchObject({
      role: 'button',
      name: 'Kunde anlegen',
      testId: 'kunde-anlegen',
      box: { width: 200, height: 40 }
    })
    const field = await host.browser.hitTest(document, { x: 60, y: 115 })
    const facts = await host.browser.describe(field)
    expect(facts).toMatchObject({ role: 'textbox', name: 'Passwort' })
    expect(JSON.stringify(facts)).not.toContain('geheim')

    // Ein Link in der Seite: neues Dokument, gleiche Zahl wäre ein anderer Knoten.
    await host.browser.run(a, 'document.getElementById("weiter").click()')
    await waitUntil(async () => (await host.browser.guests()).some((guest) => guest.url === `${a}/b`), {
      timeoutMsg: 'Der Link in der Seite führte nicht weiter.'
    })
    expect(await host.browser.describe(button)).toEqual({ reason: 'stale-document' })
    expect(await host.browser.hitTest(document, { x: 60, y: 35 })).toEqual({ reason: 'stale-document' })
    await waitUntil(async () => (await inPage(() => window.__snapshots.at(-1))).url === `${a}/b`, {
      timeoutMsg: 'Der Stand nennt die neue Adresse nicht.'
    })
    expect(await inPage(() => window.__snapshots.at(-1))).toMatchObject({ canGoBack: true, documentEpoch: 2 })
  })

  test('gibt jeder Quelle eine flüchtige Partition ohne App-Preload; ein Cookie ist nach Schließen und Neuöffnen weg', async () => {
    const first = await openShown(`${a}/cookie`)
    expect(await host.browser.run(a, 'document.cookie')).toBe('k=1')
    expect(await host.browser.run(a, 'typeof window.minimap + typeof require + typeof process')).toBe(
      'undefinedundefinedundefined'
    )
    // Ein zweiter Tab derselben Quelle teilt die Partition.
    const second = await api('openTab', { tabId: nextTab(), source: sourceOf(`${a}/b`) })
    expect(second).toHaveProperty('documentEpoch')
    await waitUntil(async () => (await host.browser.guests()).length === 2)
    await api('closeTab', { tabId: first.tabId })
    expect(await host.browser.run(`${a}/b`, 'document.cookie')).toBe('k=1')
    await api('closeTab', { tabId: `e2e-${tabCount}` })
    await noGuests()
    await openShown(`${a}/b`)
    expect(await host.browser.run(a, 'document.cookie')).toBe('')
  })

  test('meldet den Absturz, antwortet dann mit crashed und hängt beim Neuladen wieder an', async () => {
    const { tabId, document } = await openShown(`${a}/`)
    await host.browser.act(a, 'crash')
    await waitUntil(async () => (await host.browser.hitTest(document, { x: 60, y: 35 })).reason === 'crashed', {
      timeoutMsg: 'Nach dem Absturz antwortet der Gast nicht mit crashed.'
    })
    const reloaded = await api('navigate', { tabId, action: { kind: 'reload' } })
    // Absturz und Neuladen: zwei neue Dokumente.
    expect(reloaded).toEqual({ documentEpoch: 3 })
    await loaded(a)
    expect((await host.browser.guests())[0]).toMatchObject({ attached: true })
    expect(await host.browser.hitTest({ tabId, documentEpoch: 3 }, { x: 60, y: 35 })).toMatchObject({
      backendNodeId: expect.any(Number)
    })
  })

  test('ein zweites Anhängen scheitert, ein gelöster Debugger ergibt capability-unavailable, Neuladen hängt ihn wieder an', async () => {
    const { tabId, document } = await openShown(`${a}/`)
    expect(await host.browser.act(a, 'attach')).toMatch(/already attached/i)
    await host.browser.act(a, 'detach')
    expect(await host.browser.hitTest(document, { x: 60, y: 35 })).toEqual({ reason: 'capability-unavailable' })
    const reloaded = await api('navigate', { tabId, action: { kind: 'reload' } })
    await loaded(a)
    expect(
      await host.browser.hitTest({ tabId, documentEpoch: reloaded.documentEpoch }, { x: 60, y: 35 })
    ).toMatchObject({ backendNodeId: expect.any(Number) })
  })

  test('gibt Esc im Gast an die App weiter', async () => {
    await inPage(() => {
      window.__escapes = []
      window.minimap.browser.onEscape((value) => window.__escapes.push(value.tabId))
    })
    const { tabId } = await openShown(`${a}/`)
    await host.browser.act(a, 'escape')
    await waitUntil(async () => (await inPage(() => window.__escapes)).includes(tabId), {
      timeoutMsg: 'Esc im Gast kam nicht als browser.escape an.'
    })
    expect(await host.browser.appFocused(page())).toBe(true)
    expect((await host.browser.guests())[0]).toMatchObject({ focused: false })
  })

  test('setzt die Lage mit dem Zoom der App und nimmt einen inaktiven Tab ab; dann gibt es kein CDP', async () => {
    const { tabId, document } = await openShown(`${a}/`)
    const rect = { x: 40, y: 60, width: 300, height: 200 }
    await show(tabId, rect)
    await waitUntil(async () => (await host.browser.act(a, 'bounds')) === JSON.stringify(rect))
    await host.browser.zoom(page(), 1.25)
    await show(tabId, rect)
    await waitUntil(
      async () => (await host.browser.act(a, 'bounds')) === JSON.stringify({ x: 50, y: 75, width: 375, height: 250 }),
      { timeoutMsg: 'Die View folgt dem Zoom der App nicht.' }
    )
    await conceal(tabId)
    await waitUntil(async () => (await host.browser.act(a, 'bounds')) === '', {
      timeoutMsg: 'Der inaktive Tab hängt noch am Fenster.'
    })
    expect(await host.browser.hitTest(document, { x: 60, y: 35 })).toEqual({ reason: 'hidden' })
    expect(await api('freeze', { tabId })).toEqual({ reason: 'hidden' })
  })

  // Die Pixelprüfung gilt für Windows (Spike 03); `@nur-windows` listet den Fall nur dort (playwright.config.mjs).
  test(
    'lässt bei App-Zoom 0,8 bis 1,5 kein Pixel der Gastfläche unbedeckt (Windows)',
    { tag: '@nur-windows' },
    async () => {
      const { tabId } = await openShown(`${a}/b`)
      await inPage((rect) => {
        const surface = document.createElement('div')
        surface.id = 'e2e-gastflaeche'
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
      }, area)
      const scale = await host.browser.scaleFactor(page())
      test.info().annotations.push({ type: 'Skalierung', description: String(scale) })
      try {
        for (const zoom of [0.8, 1, 1.25, 1.5]) {
          await host.browser.zoom(page(), zoom)
          await pause(100)
          await show(tabId)
          await pause(300)
          expect(await host.browser.magentaPixels(page()), `Zoom ${zoom}`).toBe(0)
        }
      } finally {
        await inPage(() => document.getElementById('e2e-gastflaeche')?.remove())
      }
    }
  )

  test('friert den Clickdummy ein: JPEG, verbergen, Fokus an die App; bis verborgen p95 ≤ 150 ms', async () => {
    test.setTimeout(120_000)
    const { tabId } = await openShown(`${a}/clickdummy`)
    await show(tabId, { x: 0, y: 40, width: 1000, height: 650 })
    await pause(500)
    const times = await inPage(async (tabId) => {
      const browser = window.minimap.browser
      const frame = () => new Promise((done) => requestAnimationFrame(() => done(undefined)))
      const measured = []
      for (let run = 0; run < 20; run++) {
        const start = performance.now()
        const frozen = await browser.freeze({ tabId })
        if ('reason' in frozen) return frozen.reason
        const url = URL.createObjectURL(new Blob([frozen.jpeg], { type: 'image/jpeg' }))
        const image = document.createElement('img')
        image.src = url
        await image.decode()
        Object.assign(image.style, { position: 'fixed', left: '0', top: '40px', width: '1000px' })
        document.body.append(image)
        await frame()
        await frame()
        browser.hide({ tabId, frozenId: frozen.frozenId })
        // Eine Anfrage danach kommt erst nach `hide` an: dann ist die View verborgen.
        await browser.restore()
        measured.push(performance.now() - start)
        browser.thaw({ tabId })
        await frame()
        await frame()
        image.remove()
        URL.revokeObjectURL(url)
        await new Promise((done) => setTimeout(done, 50))
      }
      return measured
    }, tabId)
    expect(Array.isArray(times), `Einfrieren scheiterte: ${times}`).toBe(true)
    const sorted = [...times].sort((x, y) => x - y)
    const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1]
    const scale = await host.browser.scaleFactor(page())
    test
      .info()
      .annotations.push({ type: 'Einfrieren p95', description: `${Math.round(p95)} ms bei Skalierung ${scale}` })
    if (process.platform === 'win32') expect(p95).toBeLessThanOrEqual(150)
    expect(await host.browser.appFocused(page())).toBe(true)
  })

  test('schließt die Gäste mit ihrem Fenster (Ende des Fensterbereichs)', async () => {
    await openShown(`${a}/`)
    await openShown(`${b}/b`)
    expect(await host.browser.guests()).toHaveLength(2)
    // Mit der Startseite daneben: Schließt das letzte Fenster, endet die App (`window-all-closed`).
    await showStartPage()
    await host.window.close('Polarstern')
    await noGuests()
    // Der nächste Fall öffnet die Umgebung wieder (afterEach).
  })

  test('hinterlässt nach 20 Zyklen (8 Absturz, 8 Schließen, 4 beforeunload) keine WebContents und keinen Renderer', async () => {
    test.setTimeout(180_000)
    // Ein eben geschlossenes Fenster (Fall davor) soll nicht als Rest zählen.
    await pause(1000)
    const before = await host.browser.census()
    const kinds = [...Array(8).fill('crash'), ...Array(8).fill('close'), ...Array(4).fill('unload')]
    for (const kind of kinds) {
      const { tabId } = await openShown(kind === 'unload' ? `${a}/unload` : `${a}/`)
      if (kind === 'crash') await host.browser.act(a, 'crash')
      // Erst eine Geste macht `beforeunload` wirksam.
      if (kind === 'unload') await host.browser.act(a, 'click')
      await api('closeTab', { tabId })
      await noGuests()
    }
    await waitUntil(
      async () => {
        const after = await host.browser.census()
        return JSON.stringify(after.ids) === JSON.stringify(before.ids) && after.renderers <= before.renderers
      },
      { timeout: 20_000, timeoutMsg: 'Nach den Zyklen blieben WebContents oder Renderer übrig.' }
    )
  })
})
