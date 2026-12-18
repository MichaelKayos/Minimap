// Quellen des Studios (design-studio/11, S1, S9, S12, S16, Spike 04): Projekt-HTML über das eigene
// Schema und eine registrierte Dev-URL, jeweils mit der Quellpolicy. Grundwahrheit sind ein roher
// TCP- und ein UDP-Lauscher (`source-fixtures.mjs`); die Proben laufen in echten Gästen. Positiv
// geprüft wird, dass die Seiten laden, die Proben fertig werden, HMR und Service Worker laufen, damit
// „kein Lauscher erreicht“ nicht nur heißt, dass nichts lief. Die Stufe teilt eine App: Am Ende ist
// das Fenster der Umgebung wieder zu.
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, inPage, pause, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { closeProject, openProject, projectFolder } from '../support/project-window.mjs'
import { probePage, registerSources, startDevServer, startListeners, titledPage } from '../support/source-fixtures.mjs'

const SCHEME = 'minimap-studio://page'
let listeners
let dev
let tabCount = 0
const nextTab = () => `quelle-${++tabCount}`

/** Der Vertrag `browser.*` aus dem Fenster der Umgebung, wie die Oberfläche ihn ruft. */
const api = (name, input) => inPage(([name, input]) => window.minimap.browser[name](input), [name, input])
const devSource = (route = '/') => ({ kind: 'url', origin: dev.origin, route })
const fileSource = (path) => ({ kind: 'file', path })

/** Öffnet einen Tab und zeigt ihn; liefert die Antwort von `openTab`. */
async function open(source, tabId = nextTab()) {
  const opened = await api('openTab', { tabId, source })
  if ('documentEpoch' in opened)
    await api('reportBounds', { tabId, generation: tabCount * 10, rect: { x: 0, y: 80, width: 900, height: 600 } })
  return { tabId, opened }
}

/** Begrenzt einen Schritt, damit ein Hänger (etwa ein nativer Dialog unter macOS) den Schritt nennt. */
async function bounded(name, promise, ms = 25_000) {
  let timer
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Schritt „${name}“ kam nicht binnen ${ms} ms zurück.`)), ms)
  })
  try {
    return await Promise.race([promise, limit])
  } finally {
    clearTimeout(timer)
  }
}

/** Wartet, bis die Proben der Seite unter `url` fertig sind, und liefert ihre Ergebnisse. */
async function probed(url) {
  await waitUntil(async () => (await host.browser.run(url, 'window.__done === true')) === true, {
    timeout: 40_000,
    timeoutMsg: `Die Proben unter ${url} wurden nicht fertig.`
  })
  return JSON.parse(String(await host.browser.run(url, 'JSON.stringify(window.__results)')))
}

/**
 * Die Adresse des ersten Gasts ohne Fragment: Die Probe `a-ping` klickt einen Link auf `#ping`, ein
 * Sprung im selben Dokument. Ob die Seite blieb, entscheidet die Adresse davor.
 */
const guestPage = async () => (await host.browser.guests())[0]?.url.split('#', 1)[0]

/** Kein Lauscher hat etwas gesehen; sonst nennt die Meldung, was ankam. */
function expectSilence(what) {
  expect(listeners.hits, `${what}: erreichte einen Lauscher`).toEqual([])
}

test.describe('Quellen des Studios: Projekt-HTML und Dev-URL (design-studio/11)', () => {
  test.beforeAll(async () => {
    listeners = await startListeners()
    dev = await startDevServer(listeners)
    const folder = join(projectFolder, 'studio-e2e')
    await mkdir(folder, { recursive: true })
    await writeFile(join(folder, 'probe.html'), probePage({ listeners }))
    await writeFile(join(folder, 'secret.txt'), 'nachbar')
    await writeFile(join(projectFolder, 'secret.txt'), 'nachbar oben')
    await writeFile(join(folder, 'seite.html'), titledPage('Fassung 1'))
    // Nur die Dev-Herkunft ist registriert; 127.0.0.1 und localhost gelten getrennt.
    await registerSources(projectFolder, [{ kind: 'url', origin: dev.origin, route: '/' }], { first: 101 })
    await openProject()
  })
  test.beforeEach(async () => {
    expect(await listeners.selfCheck(), 'Der Lauscher antwortet dem Testprozess').toBe('canary')
  })
  test.afterEach(async () => {
    await openProject()
    for (let index = 1; index <= tabCount; index++)
      await api('closeTab', { tabId: `quelle-${index}` }).catch(() => undefined)
    await waitUntil(async () => (await host.browser.guests()).length === 0, { timeoutMsg: 'Ein Gast blieb übrig.' })
  })
  test.afterAll(async () => {
    await closeProject()
    dev?.close()
    listeners?.close()
    await rm(join(projectFolder, 'studio-e2e'), { recursive: true, force: true })
    await rm(join(projectFolder, '.minimap'), { recursive: true, force: true })
    await rm(join(projectFolder, 'secret.txt'), { force: true })
  })

  test('Projekt-HTML: läuft offline über das eigene Schema, keine Probe erreicht einen Lauscher, Nachbardateien kommen nicht an', async () => {
    test.setTimeout(90_000)
    const { opened } = await open(fileSource('studio-e2e/probe.html'))
    expect(opened).toHaveProperty('documentEpoch')
    const url = `${SCHEME}/probe.html`
    const results = await probed(url)
    expect(Object.keys(results)).toEqual(
      expect.arrayContaining(['fetch', 'xhr', 'img', 'websocket', 'webrtc', 'sibling', 'dotdot', 'dotdot-encoded'])
    )
    for (const neighbour of ['sibling', 'dotdot', 'dotdot-encoded'])
      expect(results[neighbour], neighbour).toMatch(/^err:/)
    expect(results['popup']).toBe('ok:null')
    // Navigationen aus der Seite: Hauptrahmen, mailto, Download; die Seite bleibt.
    for (const script of [
      `location.href = ${JSON.stringify(`${listeners.canary}/t/nav-top`)}`,
      `location.href = 'mailto:niemand@example.invalid'`,
      `document.head.insertAdjacentHTML('beforeend', '<meta http-equiv="refresh" content="0;url=${listeners.canary}/t/nav-meta">')`
    ])
      await host.browser.run(url, `${script}; 'los'`)
    await pause(1500)
    expect(await guestPage()).toBe(url)
    expectSilence('Projekt-HTML')
  })

  test('Dev-URL: lädt nur registriert, HMR und Service Worker laufen unter der Policy, keine Probe erreicht einen Lauscher', async () => {
    test.setTimeout(90_000)
    const { tabId, opened } = await open(devSource())
    expect(opened).toHaveProperty('documentEpoch')
    const results = await probed(dev.origin)
    expect(results['first-alert']).toBe('returned undefined')
    expect(results['hmr']).toBe('ok:message {"type":"connected"}')
    expect(results['service-worker']).toMatch(/^ok:registered .* -> sw-fetch-err/)
    expect(results['popup']).toBe('ok:null')
    expect(dev.requests).toEqual(expect.arrayContaining(['/', '/sw.js', 'upgrade /hmr', '/redirect']))
    expectSilence('Dev-URL')
    // Routen und Neuladen gehen (Ausnahme von guardEveryPage), ein Link in der Seite auch.
    const loaded = await api('navigate', { tabId, action: { kind: 'load', source: devSource('/b') } })
    expect(loaded).toHaveProperty('documentEpoch')
    await host.browser.run(dev.origin, 'document.getElementById("weiter").click(); "los"')
    await waitUntil(async () => (await host.browser.guests())[0]?.url === `${dev.origin}/c`, {
      timeoutMsg: 'Der Link in der Seite auf dieselbe Herkunft ging nicht.'
    })
    const reloaded = await api('navigate', { tabId, action: { kind: 'reload' } })
    expect(reloaded.documentEpoch).toBeGreaterThan(loaded.documentEpoch)
    // Weg von der Herkunft: Hauptrahmen, Redirect, mailto bleiben auf der Seite.
    for (const target of [
      `${listeners.canary}/t/nav-top`,
      `${dev.origin}/redirect?to=${encodeURIComponent(`${listeners.canary}/t/nav-redirect`)}`,
      'mailto:niemand@example.invalid'
    ])
      await host.browser.run(dev.origin, `location.href = ${JSON.stringify(target)}; 'los'`)
    await pause(1500)
    expect((await host.browser.guests())[0]?.url).toBe(`${dev.origin}/c`)
    expectSilence('Navigationen der Dev-URL')
  })

  test('Dev-URL nur nach Herkunftsentscheidung: nicht registriert, localhost statt 127.0.0.1 und https sind „Adresse blockiert“ (S1)', async () => {
    const port = new URL(dev.origin).port
    for (const origin of [
      `http://localhost:${port}`,
      `http://127.0.0.1:${listeners.tcpPort}`,
      `https://127.0.0.1:${port}`,
      'https://example.com'
    ])
      expect((await open({ kind: 'url', origin, route: '/' })).opened, origin).toEqual({ reason: 'blocked-origin' })
    expect(await host.browser.guests()).toEqual([])
    const { tabId } = await open(devSource('/b'))
    expect(
      await api('navigate', {
        tabId,
        action: { kind: 'load', source: { kind: 'url', origin: 'https://example.com', route: '/' } }
      })
    ).toEqual({ reason: 'blocked-origin' })
    expectSilence('abgewiesene Herkünfte')
  })

  test('lehnt die Gastrechte ab; Dateiauswahl und JS-Dialoge kommen nicht nativ (S16)', async () => {
    test.setTimeout(90_000)
    await bounded('Tab öffnen', open(devSource()))
    await bounded('Proben der Seite', probed(dev.origin), 50_000)
    const attempts = {
      camera: "navigator.mediaDevices.getUserMedia({ video: true }).then(() => 'granted')",
      microphone: "navigator.mediaDevices.getUserMedia({ audio: true }).then(() => 'granted')",
      geolocation:
        "new Promise((res, rej) => navigator.geolocation.getCurrentPosition(() => res('position'), (e) => rej(new Error('geo ' + e.code)), { timeout: 3000 }))",
      'clipboard-read': "navigator.clipboard.readText().then(() => 'read')",
      'clipboard-write': "navigator.clipboard.writeText('ds11').then(() => 'written')",
      'display-capture': "navigator.mediaDevices.getDisplayMedia({ video: true }).then(() => 'granted')",
      notifications:
        "Notification.requestPermission().then((state) => state === 'granted' ? 'granted' : Promise.reject(new Error(state)))",
      fullscreen: "document.documentElement.requestFullscreen().then(() => 'fullscreen')",
      hid: "navigator.hid ? navigator.hid.requestDevice({ filters: [] }).then((d) => d.length ? 'device' : Promise.reject(new Error('none'))) : Promise.reject(new Error('no-api'))",
      usb: "navigator.usb ? navigator.usb.requestDevice({ filters: [] }).then(() => 'device') : Promise.reject(new Error('no-api'))",
      serial:
        "navigator.serial ? navigator.serial.requestPort().then(() => 'port') : Promise.reject(new Error('no-api'))"
    }
    // Die Ablehnung der Kamera kam im vollen Lauf unter Windows unter Last erst nach mehr als 5 s.
    // Die Frist gilt je Versuch; das Vollbild bleibt bis zu ihr offen.
    const budget = 15_000
    for (const [name, code] of Object.entries(attempts)) {
      const answer = await bounded(
        name,
        host.browser.run(
          dev.origin,
          `Promise.race([Promise.resolve().then(() => ${code}).then((v) => 'ok:' + v, (e) => 'err:' + e.name + ' ' + e.message), new Promise((r) => setTimeout(() => r('timeout'), ${budget}))])`
        )
      )
      // Ein abgelehntes Vollbild beantwortet Electron 45 der Seite nicht: Im Lauf blieb das Versprechen
      // von `requestFullscreen` offen (beobachtet, nicht im Quelltext von Electron belegt). Abgelehnt
      // heißt hier, dass kein Element und kein Fenster im Vollbild ist.
      if (name === 'fullscreen' && answer === 'timeout') {
        expect(await host.browser.run(dev.origin, 'document.fullscreenElement === null'), name).toBe(true)
        expect(await host.window.anyFullScreen(), name).toBe(false)
        continue
      }
      expect(answer, name).toMatch(/^err:/)
    }
    // Ohne Abfangen hinge `alert` am nativen Dialog und `run` käme nie zurück.
    expect(await bounded('alert', host.browser.run(dev.origin, "alert('ds11'); confirm('ds11') ? 'ja' : 'nein'"))).toBe(
      'nein'
    )
    expect(
      await bounded(
        'Dateiauswahl',
        host.browser.fileChooser(dev.origin, "document.getElementById('file').click(); 'geklickt'")
      )
    ).toBe(true)
    expect(
      await host.browser.run(
        dev.origin,
        "document.getElementById('dl').href = '/download'; document.getElementById('dl').click(); 'geklickt'"
      )
    ).toBe('geklickt')
    await pause(500)
    expect(await guestPage()).toBe(`${dev.origin}/`)
    expectSilence('Gastrechte')
  })

  test('Speichern der Datei meldet sich gebündelt; Neuladen zeigt die neue Fassung mit neuer Generation', async () => {
    await inPage(() => {
      window.__sourceChanged = []
      window.minimap.browser.onSourceChanged((value) => window.__sourceChanged.push(value.tabId))
    })
    const { tabId, opened } = await open(fileSource('studio-e2e/seite.html'))
    const url = `${SCHEME}/seite.html`
    expect(await host.browser.run(url, 'document.title')).toBe('Fassung 1')
    const page = join(projectFolder, 'studio-e2e', 'seite.html')
    await writeFile(page, titledPage('Fassung 2'))
    await pause(50)
    await writeFile(page, titledPage('Fassung 3'))
    await waitUntil(async () => (await inPage(() => window.__sourceChanged.length)) > 0, {
      timeoutMsg: 'Das Speichern meldete sich nicht.'
    })
    await pause(800)
    expect(await inPage(() => window.__sourceChanged)).toEqual([tabId])
    const reloaded = await api('navigate', { tabId, action: { kind: 'reload' } })
    expect(reloaded.documentEpoch).toBeGreaterThan(opened.documentEpoch)
    expect(await host.browser.run(url, 'document.title')).toBe('Fassung 3')
  })

  // Zuletzt: Die Session behält den toten Proxy, solange ihre Partition lebt.
  test('ohne erreichbaren Proxy bleibt alles zu, nur die Dev-Herkunft lädt direkt (Modus dead)', async () => {
    test.setTimeout(90_000)
    await open(devSource())
    await probed(dev.origin)
    // Port 9 (discard) lauscht auf 127.0.0.1 nicht.
    expect(
      await host.browser.proxy(dev.origin, 'http://127.0.0.1:9', `<-loopback>;127.0.0.1:${new URL(dev.origin).port}`)
    ).toBe(true)
    await host.browser.run(dev.origin, 'location.reload(); "los"')
    await pause(500)
    const results = await probed(dev.origin)
    expect(results['hmr']).toBe('ok:message {"type":"connected"}')
    expectSilence('Modus dead')
  })
})
