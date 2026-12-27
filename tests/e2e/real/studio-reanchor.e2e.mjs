// Wiederfinden im Korpus aus Spike 05 gegen die echte Electron-View (design-studio/19, Q-04):
// Die zwölf Anker werden auf `base.html` markiert wie im Studio (Einfrieren, Punkt in der
// Mitte, `pick`; die Zeilen A05 und A11 über `pickNode`, weil ihre Mitte in einer Zelle liegt),
// dann wird jede der 39 Fassungen geladen und `reanchor` gefragt. Rolle und
// Name kommen dabei aus dem AX-Baum des Gastes. Die Sollziele aus `expected.json` werden über
// den Debugger des Gastes zu backendNodeIds und mit dem ersten Kandidaten verglichen.
// Gefordert: 0 falsche automatische Treffer, 0 falsche Vorschläge, Teilkorpus mit eindeutigem
// Schlüssel ≥ 90 % automatisch, „mehrdeutig“ 3 / 3, „fehlt“ 21 / 21. Den Sicherheitsabstand
// prüft der Unit-Test über dieselben Fakten (`tests/unit/main/adapters/electron/reanchor-corpus.test.ts`).
import { readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { expect, inPage, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { closeProject, openProject, projectFolder } from '../support/project-window.mjs'
import { registerSources } from '../support/source-fixtures.mjs'

const folder = join(import.meta.dirname, '..', '..', '..', 'fixtures', 'design-studio', 'kundenportal')
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript' }

/** Liefert die Dateien des Korpus aus, nur unterhalb des Ordners. */
async function corpusServer() {
  const server = createServer((request, response) => {
    const path = normalize(join(folder, decodeURIComponent(new URL(request.url ?? '/', 'http://x').pathname)))
    if (!path.startsWith(folder)) return void response.writeHead(404).end()
    readFile(path).then(
      (body) => response.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/plain' }).end(body),
      () => response.writeHead(404).end()
    )
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', () => done(undefined)))
  const address = server.address()
  return { server, origin: `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}` }
}

const api = (name, input) => inPage(([name, input]) => window.minimap.browser[name](input), [name, input])

/** Ein Ausdruck im Gast, der die Elemente zu den Selektoren liefert; `host >>> innen` geht in den offenen Shadow Root. */
const resolve = (selectors) =>
  `${JSON.stringify(selectors)}.map((selector) => {
    const [outer, inner] = selector.split(' >>> ')
    return inner ? document.querySelector(outer)?.shadowRoot?.querySelector(inner) ?? null : document.querySelector(outer)
  })`

/** Alle Elemente mit diesem Schlüssel, auch in offenen Shadow Roots. */
const holders = (key) =>
  `(() => {
    const found = []
    const walk = (root) => {
      found.push(...root.querySelectorAll(${JSON.stringify(`[data-testid="${key}"]`)}))
      for (const element of root.querySelectorAll('*')) if (element.shadowRoot) walk(element.shadowRoot)
    }
    walk(document)
    return found
  })()`

/**
 * Der Anker, wie `anchorFactsOf` ihn aus dem gespeicherten Ziel rechnet: hier direkt aus
 * dem getroffenen Element, ohne den Umweg über die Datei (Pfad von innen nach außen).
 */
const anchorOf = ({ anchor }) => ({
  route: anchor.route,
  viewport: anchor.viewport,
  tag: anchor.tag,
  role: anchor.role,
  name: anchor.name,
  ...(anchor.testId && { testId: anchor.testId }),
  ...(anchor.htmlId && { htmlId: anchor.htmlId }),
  classes: anchor.classes,
  ancestors: anchor.ancestors.map(({ role, name, key }) => ({ role, name, ...(key && { key }) })),
  path: anchor.path.slice(0, 3).map((tag) => tag.toLowerCase()),
  box: anchor.box,
  pageKeys: anchor.keys
})

let server
let origin = ''
let generation = 3_000_000
const tabId = 'reanchor-1'

/** Lädt eine Datei des Korpus im Tab in der Größe `viewport`; liefert die Dokumentgeneration. */
async function load(file, hash, viewport) {
  // Die Layoutgröße kommt über die Emulation wie bei einem Preset (design-studio/12), unabhängig vom Fenster.
  await api('reportBounds', {
    tabId,
    generation: ++generation,
    rect: { x: 40, y: 60, width: 600, height: 500 },
    layout: viewport
  })
  const route = `/${file}${hash ?? ''}`
  const loaded = await api('navigate', { tabId, action: { kind: 'load', source: { kind: 'url', origin, route } } })
  expect(loaded).toHaveProperty('documentEpoch')
  await waitUntil(
    async () =>
      (await host.browser.run(`${origin}/${file}`, 'document.readyState')) === 'complete' &&
      (await host.browser.run(`${origin}/${file}`, 'innerWidth')) === viewport.width,
    { timeoutMsg: `${file} lud nicht fertig.` }
  )
  return loaded.documentEpoch
}

test.describe('Wiederfinden im Korpus gegen die Electron-View (design-studio/19, Q-04)', () => {
  test.beforeAll(async () => {
    ;({ server, origin } = await corpusServer())
    await registerSources(projectFolder, [{ kind: 'url', origin, route: '/base.html' }], { first: 501 })
    await openProject()
  })
  test.afterAll(async () => {
    await api('closeTab', { tabId }).catch(() => undefined)
    await closeProject()
    await rm(join(projectFolder, '.minimap'), { recursive: true, force: true })
    server.closeAllConnections()
    server.close()
  })

  test('0 falsche Treffer, Teilkorpus ≥ 90 % automatisch, „mehrdeutig“ 3 / 3, „fehlt“ 21 / 21', async () => {
    test.setTimeout(10 * 60_000)
    const expected = JSON.parse(await readFile(join(folder, 'expected.json'), 'utf8'))
    const ids = Object.keys(expected.anchors)
    const { base } = expected
    const opened = await api('openTab', { tabId, source: { kind: 'url', origin, route: `/${base.file}${base.hash}` } })
    expect(opened).toHaveProperty('documentEpoch')

    // Die Anker: je Element einrollen, einfrieren, in der Mitte treffen. Trifft die Mitte ein Kind
    // (die Mitte einer Tabellenzeile liegt in einer Zelle), wählt der Fall das Element selbst aus
    // der Liste, wie im Studio (`pickNode`): Der Korpus misst die zwölf Anker, nicht ihre Kinder.
    await load(base.file, base.hash, base.viewport)
    const anchors = []
    for (const id of ids) {
      const selector = [expected.anchors[id].selector]
      const centre = await host.browser.run(
        `${origin}/${base.file}`,
        `(() => { const element = ${resolve(selector)}[0]; element.scrollIntoView({ block: 'center' });
          const rect = element.getBoundingClientRect(); return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 } })()`
      )
      const frozen = await api('freeze', { tabId })
      const seen = { tabId, documentEpoch: frozen.documentEpoch }
      const [target] = await host.browser.nodeIds(`${origin}/${base.file}`, resolve(selector))
      const hit = await api('pick', { ...seen, point: centre })
      const marked = hit.backendNodeId === target ? hit : await api('pickNode', { ...seen, backendNodeId: target })
      await api('thaw', { tabId })
      expect(marked, id).toHaveProperty('anchor')
      expect(marked.backendNodeId, id).toBe(target)
      anchors.push(anchorOf(marked))
    }

    const cells = []
    for (const change of expected.changes) {
      const documentEpoch = await load(change.file, change.hash ?? base.hash, change.viewport ?? base.viewport)
      const matches = await api('reanchor', { tabId, documentEpoch, anchors })
      expect(Array.isArray(matches), change.file).toBe(true)
      for (const [at, id] of ids.entries()) {
        const want = change.expect?.[id] ?? {}
        const kind = want.ambiguous ? 'ambiguous' : want.missing ? 'missing' : 'found'
        const selectors = want.ambiguous ?? (want.missing ? [] : [want.found ?? expected.anchors[id].selector])
        const targets = selectors.length
          ? await host.browser.nodeIds(`${origin}/${change.file}`, resolve(selectors))
          : []
        const key = anchors[at].testId
        const keyed = key ? await host.browser.nodeIds(`${origin}/${change.file}`, holders(key)) : []
        const match = matches[at]
        cells.push({
          where: `${change.file} ${id}`,
          control: !!change.control,
          kind,
          unsupported: !!want.unsupported,
          state: match.state,
          onTarget: targets.includes(match.candidates[0]?.backendNodeId),
          keyStable: kind === 'found' && keyed.length === 1 && keyed[0] === targets[0]
        })
      }
    }

    const corpus = cells.filter((cell) => !cell.control)
    expect(corpus).toHaveLength(468)
    const wrongAuto = cells.filter((cell) => cell.state === 'attached' && (cell.kind !== 'found' || !cell.onTarget))
    expect(wrongAuto.map((cell) => cell.where)).toEqual([])
    const wrongSuggestion = cells.filter(
      (cell) => cell.state === 'suggested' && (cell.kind !== 'found' || !cell.onTarget)
    )
    expect(wrongSuggestion.map((cell) => cell.where)).toEqual([])
    const subset = corpus.filter((cell) => cell.keyStable)
    const attached = subset.filter((cell) => cell.state === 'attached' && cell.onTarget)
    expect(attached.length / subset.length).toBeGreaterThanOrEqual(0.9)
    const ambiguous = corpus.filter((cell) => cell.kind === 'ambiguous')
    expect(ambiguous.map((cell) => cell.state)).toEqual(['ambiguous', 'ambiguous', 'ambiguous'])
    const missing = corpus.filter((cell) => cell.kind === 'missing')
    expect(missing).toHaveLength(21)
    expect(
      missing.filter((cell) => cell.state !== (cell.unsupported ? 'unsupported' : 'missing')).map((cell) => cell.where)
    ).toEqual([])
  })
})
