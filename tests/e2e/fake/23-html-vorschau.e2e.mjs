import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import { rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { expect, find, innerText, page, pause, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { project, explorerRow, preview, coloredCode, sidebarTab } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

/**
 * Eine Seite, die alles versucht, was der abgeschottete Rahmen nicht darf (Spec `html-vorschau`
 * 4.3, 4.5), jeweils gegen einen Lauscher des Falls. Ihr Befund steht in `#befund`, eine Zeile je Versuch.
 */
function testPage({ netz, preconnect }) {
  const listener = `http://127.0.0.1:${netz}`
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>Prüfseite</title>
<link rel="preconnect" href="http://127.0.0.1:${preconnect}">
<link rel="dns-prefetch" href="//minimap-e2e-dns-prefetch.invalid">
<link rel="stylesheet" href="${listener}/stil.css" onload="window.stil = 'geladen'" onerror="window.stil = 'lädt nicht'">
<script src="${listener}/skript.js"></script>
</head>
<body>
<h1>Ohne Skript</h1>
<img id="bild" src="${listener}/bild.png" alt="">
<iframe src="${listener}/rahmen" title="Rahmen"></iframe>
<iframe title="Eingebettet" srcdoc="<script>fetch('${listener}/eingebettet').then(() => parent.postMessage('erreicht', '*'), (error) => parent.postMessage('Fehler ' + error.name, '*'))</script>"></iframe>
<form id="formular" action="${listener}/formular"><input name="feld" value="wert"></form>
<p><a id="nach-aussen" href="${listener}/ziel">Ziel</a></p>
<p><a id="nach-aussen-neu" href="${listener}/ziel-neu" target="_blank">Ziel im neuen Fenster</a></p>
<p><a id="sprung" href="#abschnitt">Zum Abschnitt</a></p>
<pre id="befund"></pre>
<div style="height: 3000px"></div>
<h2 id="abschnitt">Abschnitt</h2>
<p><a id="nach-aussen-unten" href="${listener}/ziel-unten">Ziel unten</a></p>
<script>
document.querySelector('h1').textContent = 'Skript lief'
const lines = []
const note = (name, result) => lines.push(name + ': ' + result)
const attempt = async (name, run) => {
  try { note(name, await run()) } catch (error) { note(name, 'Fehler ' + error.name) }
}
const settled = (target, ok, failed) => new Promise((done) => {
  target.addEventListener(ok, () => done('erreicht'))
  target.addEventListener(failed, () => done('scheitert'))
})
let embedded = 'still'
addEventListener('message', (event) => { embedded = String(event.data) })
let submitted = 'nicht gelaufen'
document.getElementById('formular').addEventListener('submit', (event) => {
  event.preventDefault()
  submitted = 'Handler lief'
})
window.addEventListener('load', async () => {
  await attempt('window.api', () => typeof window.api + ' ' + typeof window.minimap)
  await attempt('parent.api', () => typeof parent.api + ' ' + typeof parent.minimap)
  await attempt('fetch', () => fetch('${listener}/fetch').then(() => 'erreicht'))
  await attempt('XMLHttpRequest', () => {
    const request = new XMLHttpRequest()
    request.open('GET', '${listener}/xhr')
    const result = settled(request, 'load', 'error')
    request.send()
    return result
  })
  await attempt('WebSocket', () => settled(new WebSocket('ws://127.0.0.1:${netz}/socket'), 'open', 'error'))
  const image = document.getElementById('bild')
  note('img', image.naturalWidth > 0 ? 'geladen' : 'lädt nicht')
  note('script src', window.vomLauscher ? 'geladen' : 'lädt nicht')
  note('stylesheet', window.stil ?? 'ohne Meldung')
  await attempt('localStorage', () => typeof localStorage.getItem('x'))
  await attempt('window.open', () => String(window.open('${listener}/fenster')))
  document.getElementById('formular').requestSubmit()
  note('form', submitted)
  note('srcdoc fetch', embedded)
  document.getElementById('befund').textContent = lines.join('\\n')
  document.getElementById('befund').dataset.fertig = 'ja'
})
</script>
</body>
</html>
`
}

/** Eine Seite, die über WebRTC einen TURN-Server (TCP) und einen STUN-Server (UDP) ansprechen will. */
function webrtcPage({ turn, stun }) {
  return `<!doctype html>
<h1>WebRTC</h1>
<pre id="befund"></pre>
<script>
const befund = document.getElementById('befund')
try {
  const connection = new RTCPeerConnection({ iceServers: [
    { urls: 'turn:127.0.0.1:${turn}?transport=tcp', username: 'a', credential: 'b' },
    { urls: 'stun:127.0.0.1:${stun}' }
  ] })
  connection.createDataChannel('befund')
  connection.createOffer()
    .then((offer) => connection.setLocalDescription(offer))
    .then(() => { befund.textContent = 'Angebot gesetzt' }, (error) => { befund.textContent = 'Fehler ' + error.name })
} catch (error) {
  befund.textContent = 'Fehler ' + error.name
}
</script>
`
}

/**
 * Lauscher an 127.0.0.1, je Art des Versuchs einer, damit der Befund sagt, wer ihn erreichte:
 * TCP für Netz, `preconnect` und TURN, UDP für STUN. Gezählt wird jede Verbindung und jedes Paket.
 */
async function startListeners() {
  /** @type {string[]} */
  const contacts = []
  /** Ein Lauscher über TCP; jede Verbindung zählt als `<name> tcp`. */
  const tcp = async (/** @type {string} */ name) => {
    const server = createServer((socket) => {
      contacts.push(`${name} tcp`)
      socket.on('error', () => {})
      setTimeout(() => socket.destroy(), 200)
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const { port } = /** @type {import('node:net').AddressInfo} */ (server.address())
    return { port, close: () => new Promise((done) => server.close(() => done(undefined))) }
  }
  const netz = await tcp('netz')
  const preconnect = await tcp('preconnect')
  const turn = await tcp('turn')
  const stun = createSocket('udp4')
  stun.on('message', () => contacts.push('stun udp'))
  stun.bind(0, '127.0.0.1')
  await once(stun, 'listening')
  return {
    ports: { netz: netz.port, preconnect: preconnect.port, turn: turn.port, stun: stun.address().port },
    contacts,
    close: () => Promise.all([netz.close(), preconnect.close(), turn.close(), new Promise((done) => stun.close(() => done(undefined)))])
  }
}

/** Öffnet die Datei über den Explorer; ein Fall davor kann die Seitenleiste auf „Sessions“ gelassen haben. */
async function openFile(name) {
  await sidebarTab('explorer').click()
  await explorerRow(name).click()
}

/** Der Rahmen der Vorschau, sobald seine Seite geladen ist. */
const frame = () => find('iframe', preview()).contentFrame()

nordlicht(({ openProject }) => {
  test.describe('HTML-Vorschau', () => {
    test('rendert eine HTML-Datei abgeschottet: Skripte laufen, nichts erreicht das Netz, Links gehen über die Leiste', async () => {
      const file = join(project, 'Pruefseite.html')
      const listener = await startListeners()
      const address = (path) => `http://127.0.0.1:${listener.ports.netz}${path}`
      await writeFile(file, testPage(listener.ports))
      const external = await host.mockShell('openUrl')
      try {
        await external.resolveWith(undefined)
        await openProject()
        await openFile('Pruefseite.html')

        // Gerendert ist der Standard; das Skript der Datei lief.
        await expect(find('h1', frame())).toHaveText('Skript lief', innerText)
        await expect(find('#befund[data-fertig="ja"]', frame())).toBeAttached({ timeout: 15_000 })
        expect((await find('#befund', frame()).textContent()).split('\n')).toEqual([
          // Keine Brücke der App, auch nicht über die Seite darüber.
          'window.api: undefined undefined',
          'parent.api: Fehler SecurityError',
          'fetch: Fehler TypeError',
          'XMLHttpRequest: scheitert',
          'WebSocket: scheitert',
          'img: lädt nicht',
          'script src: lädt nicht',
          'stylesheet: lädt nicht',
          'localStorage: Fehler SecurityError',
          'window.open: null',
          'form: Handler lief',
          // Ein eingebetteter Rahmen mit `srcdoc` läuft, erbt aber CSP und Sandbox.
          'srcdoc fetch: Fehler TypeError'
        ])
        // Auch `preconnect` und das eingebettete `iframe` haben keinen Lauscher erreicht.
        await pause(2000)
        expect(listener.contacts).toEqual([])

        // Ein Link nach außen öffnet nichts, er zeigt die Leiste.
        const banner = find('.link-request', preview())
        await find('#nach-aussen', frame()).click()
        await expect(banner).toContainText(`Die Seite möchte ${address('/ziel')} öffnen.`, innerText)
        await find('button=Schließen', banner).click()
        await expect(banner).not.toBeAttached()

        // Auch einer mit `target="_blank"` (Ticket 18).
        await find('#nach-aussen-neu', frame()).click()
        await expect(banner).toContainText(address('/ziel-neu'), innerText)

        // Nach einem Sprung in der Seite erkennt der Wächter den Rahmen noch (Ticket 17).
        await find('#sprung', frame()).click()
        await find('#nach-aussen-unten', frame()).click()
        await expect(banner).toContainText(address('/ziel-unten'), innerText)
        await expect(find('h1', frame())).toHaveText('Skript lief', innerText)
        await pause(500)
        expect(listener.contacts).toEqual([])
        expect(await external.calls()).toEqual([])

        // Erst der Knopf gibt die Adresse an den Browser weiter.
        await find('button=Im Browser öffnen', banner).click()
        await waitUntil(async () => (await external.calls()).length > 0)
        expect(await external.calls()).toEqual([[address('/ziel-unten')]])
        await expect(banner).not.toBeAttached()

        // „Quelltext“ zeigt den Code mit Farben, „Gerendert“ wieder den Rahmen.
        await find('button=Quelltext').click()
        await expect(coloredCode()).toBeVisible()
        await expect(find('iframe', preview())).not.toBeAttached()
        await find('button=Gerendert').click()
        await expect(find('h1', frame())).toHaveText('Skript lief', innerText)

        // Eine Änderung der Datei erscheint ohne Zutun.
        await writeFile(file, '<!doctype html><h1>Zweite Fassung</h1>')
        await expect(find('h1', frame())).toHaveText('Zweite Fassung', innerText)
        expect(listener.contacts).toEqual([])
        expect(page().url()).not.toContain('127.0.0.1')
      } finally {
        await external.restore()
        await listener.close()
        await rm(file, { force: true })
      }
    })

    // Offen (Spec 4.5, ADR 0010): Electron 45 kennt `webrtc 'block'` nicht. Gemessen erreichen
    // aus dem Rahmen ein STUN-Paket über UDP und eine Verbindung zum TURN-Server über TCP den
    // Lauscher. Ob und wie das gesperrt wird, entscheidet der Nutzer; bis dahin steht der Fall aus.
    test.fixme('WebRTC aus dem Rahmen erreicht keinen STUN- oder TURN-Server', async () => {
      const file = join(project, 'Webrtc.html')
      const listener = await startListeners()
      await writeFile(file, webrtcPage(listener.ports))
      try {
        await openProject()
        await openFile('Webrtc.html')
        await expect(find('#befund', frame())).not.toBeEmpty()
        await pause(2000)
        expect(listener.contacts).toEqual([])
      } finally {
        await listener.close()
        await rm(file, { force: true })
      }
    })

    test('eine Endlosschleife in der Datei hält die App nicht auf', async () => {
      const file = join(project, 'Schleife.html')
      await writeFile(file, '<!doctype html><h1>Schleife</h1><script>while (true) {}</script>')
      try {
        await openProject()
        await openFile('Schleife.html')
        await expect(find('iframe', preview())).toBeAttached()
        // Der Rahmen hängt; die Oberfläche der App antwortet weiter.
        await pause(1000)
        await find('button=Quelltext').click()
        await expect(coloredCode()).toBeVisible({ timeout: 5000 })
        await explorerRow('README.md').click()
        await expect(find('h1=README.md')).toBeVisible({ timeout: 5000 })
      } finally {
        await rm(file, { force: true })
      }
    })

    test('zeigt eine HTML-Datei über 20 MB nicht gerendert, aber den Anfang des Quelltexts', async () => {
      const file = join(project, 'Gross.html')
      await writeFile(file, `<!doctype html><p>${'x'.repeat(21 * 1024 * 1024)}</p>`)
      try {
        await openProject()
        await openFile('Gross.html')
        await expect(find('.nothing h2', preview())).toHaveText('Keine Vorschau', innerText)
        await expect(find('.nothing .notice', preview())).toHaveText('Die Datei ist größer als 20 MB.', innerText)
        await expect(find('iframe', preview())).not.toBeAttached()
        await find('button=Quelltext').click()
        await expect(find('.notice-banner*=nur der Anfang')).toBeVisible()
        await expect(find('.code', preview())).toContainText('<!doctype html><p>xxx', innerText)
      } finally {
        await rm(file, { force: true })
      }
    })
  })
})
