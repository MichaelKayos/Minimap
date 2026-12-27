// Elementauswahl des Studios (design-studio/13): Der Hit-Test läuft über CDP aus dem
// Hauptprozess, die Seite bekommt keine Eingabe (Zähler bleibt 0). Ein gefülltes Feld
// erscheint nie mit seinem Wert. Ein Punkt im Viewport trifft auch nach dem Rollen
// das sichtbare Element. Nach Neuladen oder Herkunftswechsel ist die alte Generation
// veraltet; neu einfrieren, neu treffen. Prüfseite: `fixtures/design-studio/marking/page.html`.
// Gäste laden nur im Fenster einer Umgebung und nur registrierte Dev-Herkünfte (design-studio/11).
import { readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { expect, inPage, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { closeProject, openProject, projectFolder } from '../support/project-window.mjs'
import { registerSources } from '../support/source-fixtures.mjs'

const fixture = join(import.meta.dirname, '..', '..', '..', 'fixtures', 'design-studio', 'marking', 'page.html')
const SECRET = 'GEHEIM-E2E-4711'

async function devServer(body) {
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    response.end(body)
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', () => done(undefined)))
  const address = server.address()
  return { server, origin: `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}` }
}

const api = (name, input) => inPage(([name, input]) => window.minimap.browser[name](input), [name, input])
const servers = []
let a = ''
let b = ''
let generation = 2_000_000
let tabCount = 0
const rect = { x: 40, y: 60, width: 600, height: 500 }

async function openShown(url) {
  const tabId = `mk-${++tabCount}`
  const opened = await api('openTab', { tabId, source: { kind: 'url', origin: new URL(url).origin, route: '/' } })
  expect(opened).toHaveProperty('documentEpoch')
  await api('reportBounds', { tabId, generation: ++generation, rect })
  await waitUntil(async () => (await host.browser.run(url, 'document.readyState')) === 'complete', {
    timeoutMsg: `Der Gast unter ${url} lud nicht fertig.`
  })
  return tabId
}

const clicks = (url) => host.browser.run(url, 'window.__clicks')

test.describe('Elementauswahl über CDP (design-studio/13)', () => {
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
      { first: 301 }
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
    for (let index = 1; index <= tabCount; index++)
      await api('closeTab', { tabId: `mk-${index}` }).catch(() => undefined)
    await waitUntil(async () => (await host.browser.guests()).length === 0, { timeoutMsg: 'Ein Gast blieb übrig.' })
  })

  test('trifft eingefroren ohne Eingabe an die Seite; ein gefülltes Feld erscheint nie mit Wert', async () => {
    const tabId = await openShown(`${a}/`)
    await host.browser.run(
      a,
      `document.getElementById('name').value = '${SECRET}'; document.getElementById('embedded').value = '${SECRET}'; 1`
    )
    const frozen = await api('freeze', { tabId })
    expect(frozen).toHaveProperty('frozenId')
    await api('hide', { tabId, frozenId: frozen.frozenId })
    const seen = { tabId, documentEpoch: frozen.documentEpoch }

    const button = await api('pick', { ...seen, point: { x: 20, y: 20 } })
    expect(button).toMatchObject({ anchor: { tag: 'button', role: 'button', name: 'Kunde anlegen', testId: 'create' } })
    expect(button.anchor.keys).toEqual(expect.arrayContaining(['main-area', 'create', 'name-field', 'save']))
    expect(button.anchor.route).toBe('/')

    const field = await api('pick', { ...seen, point: { x: 120, y: 110 } })
    const hover = await api('hover', { ...seen, point: { x: 120, y: 110 } })
    const list = await api('candidates', seen)
    const save = list.find((candidate) => candidate.name.startsWith('Speichern'))
    const saved = save ? await api('pickNode', { ...seen, backendNodeId: save.backendNodeId }) : undefined
    for (const answer of [field, hover, list, saved]) expect(JSON.stringify(answer ?? '')).not.toContain(SECRET)
    expect(field).toMatchObject({ anchor: { role: 'textbox', name: 'Name', testId: 'name-field' } })
    expect(await clicks(a)).toBe(0)
    await api('thaw', { tabId })
  })

  test('trifft nach dem Rollen, was im Viewport zu sehen ist; die Box im Dokument zählt den Rollweg', async () => {
    const tabId = await openShown(`${a}/`)
    await host.browser.run(a, 'scrollTo(0, 650); 1')
    const frozen = await api('freeze', { tabId })
    const marked = await api('pick', { tabId, documentEpoch: frozen.documentEpoch, point: { x: 20, y: 70 } })
    expect(marked).toMatchObject({ anchor: { testId: 'bottom', box: { y: 700 } }, box: { y: 50 } })
    expect(await clicks(a)).toBe(0)
    await api('thaw', { tabId })
  })

  test('weist nach Neuladen und Herkunftswechsel die alte Generation ab; neu eingefroren trifft es wieder', async () => {
    // testarchitektur/22: Unter Linux (xvfb) lehnt das Einfrieren nach dem Neuladen ab; nachts prüfen macOS und Windows.
    test.fixme(process.platform === 'linux', 'testarchitektur/22: Einfrieren nach Neuladen unter xvfb')
    const tabId = await openShown(`${a}/`)
    const first = await api('freeze', { tabId })
    expect(await api('pick', { tabId, documentEpoch: first.documentEpoch, point: { x: 20, y: 20 } })).toHaveProperty(
      'anchor'
    )
    await api('thaw', { tabId })
    const reloaded = await api('navigate', { tabId, action: { kind: 'reload' } })
    expect(await api('pick', { tabId, documentEpoch: first.documentEpoch, point: { x: 20, y: 20 } })).toEqual({
      reason: 'stale-document'
    })
    const second = await api('freeze', { tabId })
    expect(second.documentEpoch).toBe(reloaded.documentEpoch)
    expect(await api('pick', { tabId, documentEpoch: second.documentEpoch, point: { x: 20, y: 20 } })).toHaveProperty(
      'anchor'
    )
    await api('thaw', { tabId })
    await api('navigate', { tabId, action: { kind: 'load', source: { kind: 'url', origin: b, route: '/' } } })
    expect(await api('candidates', { tabId, documentEpoch: second.documentEpoch })).toEqual({
      reason: 'stale-document'
    })
    expect(await clicks(b)).toBe(0)
  })
})
