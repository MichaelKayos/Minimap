// Job 04 „Projektdateien lesen und ändern“, Use Case 5 (job.md): Schutz beim Ansehen. Echt sind der
// abgeschottete Rahmen (Schema `minimap-preview:`, CSP, Sandbox) und das Netz bis zu Lauschern an
// 127.0.0.1, die die Journey selbst startet. Den Browser ersetzt `host.mockShell('openUrl')`.
import { once } from 'node:events'
import { writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { byRole, expect, find, findAll, inPage, page, settleBlockedNavigation, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { closeOtherFields, coloredCode, preview } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { expectRendererError } from '../../support/logged-errors.mjs'
import { endCaseTraceBeforeHang } from '../../support/trace.mjs'
import { useStartState, fileRow, inProject, previewHeading, showFiles } from './ausgangslage.mjs'

/**
 * Eine Seite, die alles versucht, was der abgeschottete Rahmen nicht darf (Spec `html-vorschau`
 * 4.3, 4.5), jeweils gegen einen Lauscher der Journey. Ihr Befund steht in `#befund`, eine Zeile je Versuch.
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
<p><a href="${listener}/ziel">Ziel</a></p>
<p><a href="${listener}/ziel-neu" target="_blank">Ziel im neuen Fenster</a></p>
<p><a href="#abschnitt">Zum Abschnitt</a></p>
<pre id="befund"></pre>
<div style="height: 3000px"></div>
<h2 id="abschnitt">Abschnitt</h2>
<p><a href="${listener}/ziel-unten">Ziel unten</a></p>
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

/** Lauscher an 127.0.0.1 für Netz und `preconnect`; jede Verbindung zählt, mit dem Namen des Lauschers. */
async function startListeners() {
  /** @type {string[]} */
  const contacts = []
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
  return {
    ports: { netz: netz.port, preconnect: preconnect.port },
    contacts,
    close: () => Promise.all([netz.close(), preconnect.close()])
  }
}

/** Der Rahmen der Vorschau, sobald seine Seite geladen ist. */
const frame = () => find('iframe', preview()).contentFrame()
// ohne Namen: Der Befund der Prüfseite ist ein <pre> ohne zugänglichen Namen; `data-fertig` sagt, dass er steht.
const findings = () => find('#befund[data-fertig="ja"]', frame())
const linkBanner = () => find('p[role="status"]*=Die Seite möchte', preview())

/** Antwortet der Rahmen nicht binnen 300 ms, hängt sein Skript. */
async function frameAnswers() {
  const handle = await find('iframe', preview()).elementHandle()
  const content = await handle?.contentFrame()
  if (!content) return 'ohne Seite'
  const timeout = new Promise((done) => setTimeout(() => done('hängt'), 300))
  return Promise.race([content.evaluate(() => 'antwortet').catch(() => 'ohne Seite'), timeout])
}

nordlicht(({ openProject }) => {
  test.describe('Projektdateien lesen und ändern › Fremde Inhalte ansehen', () => {
    const { make, mockShell, releaseAfter } = useStartState()

    test('Eine HTML-Datei läuft abgeschottet: nichts erreicht das Netz, Links gehen erst über die Leiste an den Browser', async () => {
      // Gewollt: Den Rahmen der Prüfseite sperrt die CSP der Vorschau. Chromium meldet das ohne Adresse der Vorschau,
      // darum zählt die Meldung zur App-Seite (die übrigen Sperren tragen die Adresse der Vorschau und zählen nicht).
      expectRendererError({ message: /^Framing 'http:\/\/127\.0\.0\.1:\d+\/' violates/ })
      let listener
      let external
      const address = (path) => `http://127.0.0.1:${listener.ports.netz}${path}`
      await test.step('Umgebung Nordlicht öffnen, Pruefseite.html öffnen', async () => {
        listener = await startListeners()
        releaseAfter(() => listener.close())
        external = await mockShell('openUrl')
        await external.resolveWith(undefined)
        await make('Pruefseite.html', testPage(listener.ports))
        await openProject()
        await showFiles()
        await fileRow('Pruefseite.html').click()
        // Gerendert ist der Standard; das Skript der Datei lief.
        await expect(find('h1', frame())).toHaveText('Skript lief')
      })

      await test.step('Der Befund der Seite: keine Brücke zur App, kein Netz, kein Speicher, kein Fenster', async () => {
        await expect(findings()).toHaveText(
          [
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
          ].join('\n'),
          { timeout: 15_000 }
        )
      })

      await test.step('Link nach außen: die Leiste nennt die Adresse', async () => {
        await find('a=Ziel', frame()).click()
        await expect(linkBanner()).toContainText(`Die Seite möchte ${address('/ziel')} öffnen.`)
      })

      await test.step('„Schließen“', async () => {
        await byRole('button', 'Schließen', linkBanner()).click()
        await expect(linkBanner()).toBeHidden()
      })

      await test.step('Link mit target="_blank": wieder die Leiste', async () => {
        await find('a=Ziel im neuen Fenster', frame()).click()
        await expect(linkBanner()).toContainText(address('/ziel-neu'))
      })

      await test.step('Sprung in der Seite, dann ein Link weiter unten: die Leiste nennt ihn', async () => {
        await find('a=Zum Abschnitt', frame()).click()
        await find('a=Ziel unten', frame()).click()
        await expect(linkBanner()).toContainText(address('/ziel-unten'))
      })

      await test.step('Bis hier erreichte nichts einen Lauscher, auch nicht preconnect', async () => {
        // WebRTC prüft die Journey nicht: Es erreicht das Netz, eine bekannte Grenze (ADR 0018, dateien/33).
        expect({ contacts: listener.contacts, browser: await external.calls() }).toEqual({ contacts: [], browser: [] })
      })

      await test.step('„Im Browser öffnen“ gibt die Adresse an den Browser', async () => {
        await byRole('button', 'Im Browser öffnen', linkBanner()).click()
        await expect.poll(() => external.calls()).toEqual([[address('/ziel-unten')]])
      })

      await test.step('„Quelltext“ zeigt den Code mit Farben', async () => {
        await byRole('button', 'Quelltext').click()
        await expect(coloredCode()).toBeVisible()
      })

      await test.step('„Gerendert“ zeigt die Seite wieder', async () => {
        await byRole('button', 'Gerendert').click()
        await expect(find('h1', frame())).toHaveText('Skript lief')
      })

      await test.step('Die Datei ändert sich: die neue Fassung erscheint', async () => {
        await writeFile(inProject('Pruefseite.html'), '<!doctype html><h1>Zweite Fassung</h1>')
        await expect(find('h1', frame())).toHaveText('Zweite Fassung')
      })
    })

    test('Markdown und SVG führen nichts aus und holen nichts aus dem Netz; nur der Netzlink geht an den Browser', async () => {
      let external
      let address
      await test.step('Umgebung Nordlicht öffnen, Fremd.md öffnen', async () => {
        const script = 'window.top.fremd = true'
        await make(
          'Fremd.md',
          [
            `<script>${script}</script>`,
            `<img src="x" onerror="${script}">`,
            '![Bild aus dem Netz](https://example.invalid/pixel.png)',
            '[Netzlink](https://example.invalid/seite)',
            '[Dateilink](README.md)',
            '[Ausweg](../ausserhalb.md)'
          ].join('\n\n')
        )
        await make(
          'fremd.svg',
          `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30" onload="${script}"><script>${script}</script><image href="https://example.invalid/pixel.png"/><rect width="40" height="30" fill="red"/></svg>`
        )
        external = await mockShell('openUrl')
        await external.resolveWith(undefined)
        await openProject()
        address = page().url()
        await showFiles()
        await fileRow('Fremd.md').click()
        await expect(find('article', preview())).toContainText('<script>')
      })

      await test.step('Kein Bild im Artikel', async () => {
        await expect(findAll('article img', preview())).toHaveCount(0)
      })

      // Lokale Ziele wechseln das Feld, verlassen aber nie das Fenster (dateien/59).
      await test.step('„Dateilink“: README.md steht im Feld, nichts geht an den Browser', async () => {
        await find('a=Dateilink', preview()).click()
        await expect(previewHeading('Nordlicht')).toBeVisible()
        expect(await external.calls()).toEqual([])
      })

      await test.step('Fremd.md wieder öffnen, „Ausweg“ aus dem Projekt heraus: Fremd.md bleibt stehen', async () => {
        await fileRow('Fremd.md').click()
        await closeOtherFields()
        await find('a=Ausweg', preview()).click()
        await expect(find('a=Netzlink', preview())).toBeVisible()
      })

      await test.step('„Netzlink“: nur er geht an den Browser', async () => {
        await find('a=Netzlink', preview()).click()
        await expect.poll(() => external.calls()).toEqual([['https://example.invalid/seite']])
      })

      await test.step('Die Seite will selbst woandershin; danach lädt die Vorschau weiter nach', async () => {
        await inPage(() => {
          window.location.href = 'woanders.html'
        })
        await settleBlockedNavigation()
        await writeFile(inProject('Fremd.md'), 'Danach noch verbunden')
        // Über dem Text steht die Lesezeit („3 Wörter · 1 Min. Lesezeit“).
        await expect(find('article', preview())).toContainText('Danach noch verbunden')
        await expect(find('article', preview())).not.toContainText('Netzlink')
      })

      await test.step('Das Fenster ist noch in der App', async () => {
        expect(page().url()).toBe(address)
      })

      await test.step('fremd.svg öffnen: als Bild', async () => {
        await fileRow('fremd.svg').click()
        await expect.poll(() => find('img', preview()).evaluate((image) => image.naturalWidth)).toBe(40)
      })

      await test.step('Nichts lief, nichts kam aus dem Netz, kein Fenster mehr', async () => {
        expect({
          ran: await inPage(() => window.fremd ?? null),
          fromNet: await inPage(
            () => performance.getEntriesByType('resource').filter(({ name }) => name.startsWith('http')).length
          ),
          windows: await host.window.count()
        }).toEqual({ ran: null, fromNet: 0, windows: 1 })
      })
    })

    test('Eine Endlosschleife in einer HTML-Datei hält die App nicht auf', async () => {
      await test.step('Umgebung Nordlicht öffnen, Schleife.html öffnen', async () => {
        await make('Schleife.html', '<!doctype html><h1>Schleife</h1><script>while (true) {}</script>')
        await openProject()
        await showFiles()
        // Der Trace wartete vor jedem Klick auf das DOM des hängenden Rahmens, bis der Klick seine Frist verliert.
        await endCaseTraceBeforeHang(page())
        await fileRow('Schleife.html').click()
        await expect(find('iframe', preview())).toBeAttached()
      })

      await test.step('Das Skript im Rahmen hängt', async () => {
        await expect.poll(frameAnswers).toBe('hängt')
      })

      await test.step('„Quelltext“ antwortet trotzdem', async () => {
        await byRole('button', 'Quelltext').click()
        await expect(coloredCode()).toBeVisible({ timeout: 5000 })
      })

      await test.step('README.md öffnen antwortet trotzdem', async () => {
        await fileRow('README.md').click()
        await expect(previewHeading('Nordlicht')).toBeVisible({ timeout: 5000 })
      })
    })
  })
})
