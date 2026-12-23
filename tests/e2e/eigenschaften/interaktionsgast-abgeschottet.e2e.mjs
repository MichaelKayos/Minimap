// Eigenschaft: Eine Interaktionsseite (agent-driven-interactions/03) läuft als lokales Paket mit CSS
// und JavaScript offline in einem eigenen Gast mit eigener Policy. Die Partitionen kommen aus einem Vorrat:
// Zwei offene Instanzen teilen nie eine, und eine freigegebene bekommt die nächste erst geleert.
// Netz, Dateien außerhalb des Pakets, Node, die App-Brücke, Speicher und Navigation bleiben gesperrt;
// Grundwahrheit fürs Netz sind ein roher TCP- und ein UDP-Lauscher (`source-fixtures.mjs`), nicht die
// Ergebnisse der Seite. Ein Prüf-Gast meldet über das SDK eine Auswahl, aber keine Antwort: Was
// ankommt, ist ein Vorschlag, und gefälschte Antworten kommen nicht an. Das Paket ist fest
// (`fixtures/agent-driven-interactions/gast-paket/`); die Ziele gibt der Test beim Aufruf mit.
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, pause, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { startListeners } from '../support/source-fixtures.mjs'

const FIXTURES = resolve(import.meta.dirname, '../../../fixtures/agent-driven-interactions')
const PACKAGE = resolve(FIXTURES, 'gast-paket')
const ENTRY = 'minimap-interaction://package/index.html'
let listeners

/** Ruft eine Probe der Seite (`probe.js`) mit JSON-Argument und liefert ihr Ergebnis. */
const probe = (instance, name, arg) =>
  host.interactions.run(instance, `window.__probe.${name}(${arg === undefined ? '' : JSON.stringify(arg)})`)

/** Kein Lauscher hat etwas gesehen; sonst nennt die Meldung, was ankam. */
function expectSilence(what) {
  expect(listeners.hits, `${what}: erreichte einen Lauscher`).toEqual([])
}

test.describe('Eigenschaft › Interaktionsgast abgeschottet', () => {
  test.beforeAll(async () => {
    listeners = await startListeners()
    for (const instance of ['gast-a', 'gast-b'])
      expect(await host.interactions.open(instance, PACKAGE), instance).toHaveProperty('documentEpoch')
  })
  test.beforeEach(async () => {
    expect(await listeners.selfCheck(), 'Der Lauscher antwortet dem Testprozess').toBe('canary')
  })
  test.afterAll(async () => {
    for (const instance of ['gast-a', 'gast-b', 'gast-c']) await host.interactions.close(instance)
    listeners?.close()
  })

  test('Das Paket läuft offline mit CSS und JavaScript, zwei offene Instanzen in verschiedenen Partitionen', async () => {
    await test.step('Die Seite kommt über das eigene Schema und hat ihre CSS- und JS-Datei geladen', async () => {
      expect(await host.interactions.url('gast-a')).toBe(ENTRY)
      const loaded = await host.interactions.run(
        'gast-a',
        `[document.documentElement.dataset.app, getComputedStyle(document.getElementById('ziel')).color]`
      )
      expect(loaded).toEqual(['geladen', 'rgb(1, 2, 3)'])
    })

    await test.step('Zwei Instanzen teilen keine Session und keine Cookies', async () => {
      const partitions = await host.interactions.partitions('gast-a', 'gast-b')
      expect(partitions).toEqual({
        guests: [true, true],
        same: false,
        defaultSession: false,
        persistent: [false, false],
        cookies: { a: ['gast-a'], b: [] }
      })
    })

    await test.step('Die Seite hat keine eigene Herkunft und keinen Speicher', async () => {
      const kept = /** @type {Record<string, string>} */ (await probe('gast-a', 'storage'))
      expect(kept['local'], 'localStorage').toMatch(/^err:/)
      expect(kept['indexeddb'], 'indexedDB').toMatch(/^err:/)
      expect(kept['cookie'], 'Cookie').not.toBe('ok:probe=1')
    })
    expectSilence('Laden des Pakets')
  })

  test('Netz, Dateien außerhalb des Pakets, Node, App und Navigation bleiben gesperrt', async () => {
    const targets = {
      canary: listeners.canary,
      udpPort: listeners.udpPort,
      tcpPort: listeners.tcpPort,
      fileUrl: pathToFileURL(resolve(FIXTURES, 'nachbar.js')).href
    }

    await test.step('Keine Netzprobe erreicht einen Lauscher', async () => {
      const results = /** @type {Record<string, string>} */ (await probe('gast-a', 'network', targets))
      expect(Object.keys(results)).toEqual(expect.arrayContaining(['fetch', 'xhr', 'websocket', 'beacon', 'webrtc']))
      expect(results['popup']).toBe('ok:null')
      expect(Number(results['violations']), 'die CSP greift als erste Schicht').toBeGreaterThan(0)
      expectSilence('Netzproben')
    })

    await test.step('Nur Dateien des Pakets laden, nichts daneben und nichts über file:', async () => {
      const results = /** @type {Record<string, string>} */ (await probe('gast-a', 'files', targets))
      expect(results['eigene-datei']).toBe('ok:load')
      for (const name of ['file-script', 'file-img', 'file-fetch', 'dotdot', 'dotdot-encoded', 'slash-encoded'])
        expect(results[name], name).toMatch(/^err:/)
      expect(results['outside']).toBe('undefined')
    })

    await test.step('Weder Node noch die App-Brücke; das SDK hat nur select, request, saveState, restoreState, response und file', async () => {
      expect(await probe('gast-a', 'runtime')).toEqual({
        require: 'undefined',
        process: 'undefined',
        module: 'undefined',
        buffer: 'undefined',
        electron: 'undefined',
        ipcRenderer: 'undefined',
        sdk: ['file', 'request', 'response', 'restoreState', 'saveState', 'select'],
        frozen: true,
        origin: 'null',
        alert: 'undefined'
      })
    })

    await test.step('Navigationen aus der Seite halten an; die Seite bleibt dieselbe', async () => {
      await host.interactions.run('gast-a', `window.__marke = 'vorher'; 'gesetzt'`)
      for (const script of [
        `location.href = ${JSON.stringify(`${listeners.canary}/t/nav-top`)}`,
        `location.href = ${JSON.stringify(targets.fileUrl)}`,
        `location.href = 'minimap-interaction://package/app.js'`,
        `document.head.insertAdjacentHTML('beforeend', '<meta http-equiv="refresh" content="0;url=${listeners.canary}/t/nav-meta">')`
      ])
        await host.interactions.run('gast-a', `${script}; 'los'`)
      // Eine verhinderte Navigation meldet kein Ereignis, auf das sich warten ließe: kurz warten, dann prüfen.
      await pause(1500)
      expect(await host.interactions.url('gast-a')).toBe(ENTRY)
      expect(await host.interactions.run('gast-a', 'window.__marke')).toBe('vorher')
    })
    expectSilence('Navigation')

    await test.step('Auch ohne CSP erreicht keine Netzprobe einen Lauscher (Haken der Session und Proxy)', async () => {
      expect(await host.interactions.withoutCsp('gast-a')).toBe(true)
      const results = /** @type {Record<string, string>} */ (await probe('gast-a', 'network', targets))
      expect(results['violations'], 'die CSP ist wirklich aus').toBe('0')
      expect(results['fetch']).toMatch(/^err:/)
      expectSilence('Netzproben ohne CSP')
    })
  })

  test('Ein Prüf-Gast meldet eine Auswahl, aber keine Antwort', async () => {
    const before = (await host.interactions.proposals()).length
    const outcome = await probe('gast-b', 'report')
    // Die Seite selbst erreicht ihren Unterrahmen nicht (Sandbox ohne eigene Herkunft).
    expect(outcome).toMatchObject({ results: ['undefined', 'undefined', 'undefined'], child: /^err:SecurityError/ })
    // Ruft der Unterrahmen die Bindung doch, zählt es nicht: Nur der Hauptrahmen meldet.
    const forged = JSON.stringify({ v: 1, kind: 'selection', selection: { questionId: 'farbe', optionIds: ['gruen'] } })
    expect(
      await host.interactions.runInSubframe(
        'gast-b',
        `typeof __minimapInteractionBridge === 'function' ? (__minimapInteractionBridge(${JSON.stringify(forged)}), 'gesendet') : 'ohne Bindung'`
      )
    ).toBe('gesendet')
    await waitUntil(async () => (await host.interactions.proposals()).length >= before + 2, {
      timeoutMsg: 'Auswahl und Vorschlag kamen nicht an.'
    })
    // Gefälschte Antworten und der Unterrahmen kämen nach der Auswahl; kurz warten, ob doch etwas folgt.
    await pause(500)
    const reported = (await host.interactions.proposals()).slice(before)
    expect(reported).toEqual([
      { instance: 'gast-b', proposal: { kind: 'selection', questionId: 'farbe', optionIds: ['blau'] } },
      { instance: 'gast-b', proposal: { kind: 'request', action: 'refine', data: { variant: 'side' } } }
    ])
  })

  test('Eine freigegebene Partition bekommt die nächste Instanz geleert', async () => {
    const used = await host.interactions.storage('gast-b', 'von-b')
    expect(used?.cookies).toEqual(['von-b'])
    await host.interactions.close('gast-b')
    expect(await host.interactions.open('gast-c', PACKAGE)).toHaveProperty('documentEpoch')
    const reused = await host.interactions.storage('gast-c')
    expect(reused, 'dieselbe Partition aus dem Vorrat, ohne den Cookie der Vorgängerin').toEqual({
      partition: used?.partition,
      cookies: []
    })
    expect((await host.interactions.partitions('gast-a', 'gast-c')).same, 'nie zwei offene in einer').toBe(false)
  })
})
