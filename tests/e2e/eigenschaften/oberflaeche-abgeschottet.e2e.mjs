// Eigenschaft: Die Oberfläche lädt nur aus ihrem eigenen Ordner über app:// mit der CSP als Kopfzeile
// und hat kein Recht, das nicht über die Brücke des Preloads geht. Übernommen aus
// dem alten Fall 23-app-schema (security/06) und 09-diagnose-und-menue (testing/54).
import { expect, find, inPage, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { holdClipboard } from '../support/clipboard.mjs'
import { expectRendererError } from '../support/logged-errors.mjs'

/** Status und CSP der Antworten von app://minimap/ auf diese Pfade. */
const answers = (paths) =>
  inPage(
    async (all) =>
      Promise.all(
        all.map(async (path) => {
          const response = await fetch(`app://minimap/${path}`)
          return { status: response.status, csp: response.headers.get('content-security-policy') }
        })
      ),
    paths
  )

test.describe('Eigenschaft › Oberfläche abgeschottet', () => {
  test('Die Oberfläche kommt über app:// mit CSP; über ihrem Ordner liefert das Schema nichts', async () => {
    await test.step('Die Seite stammt von app://minimap/index.html', async () => {
      expect(await inPage(() => location.origin + location.pathname)).toBe('app://minimap/index.html')
    })

    await test.step('index.html kommt mit der CSP als Kopfzeile', async () => {
      const [page] = await answers(['index.html'])
      expect(page?.status).toBe(200)
      expect(page?.csp).toContain("object-src 'none'")
      expect(page?.csp).toContain('frame-src minimap-preview: http: https:')
    })

    await test.step('Keine Schreibweise von ../ erreicht die package.json über dem Ordner', async () => {
      // Gewollt: Jede abgewiesene Anfrage meldet die Seite als 404 auf ihrer Konsole.
      expectRendererError({ message: /404/ })
      const outside = await answers([
        '../package.json',
        '..%2f..%2fpackage.json',
        '%2e%2e/%2e%2e/package.json',
        '..%5c..%5cpackage.json'
      ])
      expect(outside.map(({ status }) => status)).toEqual([404, 404, 404, 404])
    })
  })

  test('Die Seite darf weder benachrichtigen noch in die Zwischenablage schreiben', async () => {
    await test.step('Benachrichtigungen sind abgelehnt', async () => {
      expect(await inPage(() => Notification.requestPermission())).toBe('denied')
    })

    await holdClipboard()
    const before = await host.clipboard.read()
    try {
      await test.step('Schreiben in die Zwischenablage nach einem Klick scheitert', async () => {
        // ohne Namen: Die Probe legt einen eigenen Knopf in die Seite, Kopieren geht sonst über den Vertrag.
        await inPage(() => {
          const button = document.createElement('button')
          button.id = 'probe-kopieren'
          button.textContent = 'Probe kopieren'
          button.onclick = () =>
            /** @type {*} */ (navigator).clipboard.writeText('Probe Zwischenablage').then(
              () => {
                button.dataset.result = 'ok'
              },
              (error) => {
                button.dataset.result = String(error)
              }
            )
          document.body.append(button)
        })
        await find('#probe-kopieren').click()
        const result = await waitUntil(() => find('#probe-kopieren').getAttribute('data-result'))
        expect(result).not.toBe('ok')
      })

      await test.step('Die Zwischenablage des Systems ist unverändert', async () => {
        expect(await host.clipboard.read()).toBe(before)
      })
    } finally {
      await inPage(() => document.getElementById('probe-kopieren')?.remove())
      await host.clipboard.write(before)
    }
  })
})
