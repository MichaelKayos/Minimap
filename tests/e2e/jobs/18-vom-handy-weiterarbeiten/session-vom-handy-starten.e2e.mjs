// Job 18 „Vom Handy aus weiterarbeiten“, Use Case 1 (job.md): koppeln, das Recht bekommen, eine Session starten und den
// Zugang wieder verlieren. Die gebaute Handyseite spricht mit dem echten Server der App (remote-control/03, /10); der
// Chat ist ein Ersatz (`MINIMAP_E2E_KONTEN=1`). Jede einzelne Ablehnung des Servers prüfen
// tests/unit/main/adapters/remote-control/ und tests/unit/main/remote-control/.
import { sessionTitles } from '../../fixtures/fixtures.mjs'
import { byRole, expect, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  allowStarts,
  environment,
  pairPhone,
  panel,
  shareComputer,
  storedDevices,
  togglePanel,
  useStartState
} from './ausgangslage.mjs'

const order = 'Prüfe die Navigation.'
const answer = 'Antwort aus claude'
const more = 'Und die Suche.'

/**
 * Schreibt in jedem Bild mit, wo die eigene Nachricht `text`, die Zeile darunter und die fertige Antwort davor stehen,
 * bis die nächste Antwort kommt.
 * @param {import('@playwright/test').Page} page
 * @param {string} text
 */
const watchSending = (page, text) =>
  page.evaluate(
    ([wanted, reply]) => {
      /** @type {{ lines: number, places: string }[]} */
      const seen = []
      const watched = { seen, answered: false }
      /** Wo diese Texte zu sehen sind; was nur Bildschirmleser bekommen, ist kaum größer als ein Punkt. */
      const placesOf = (/** @type {(string | undefined)[]} */ texts) => {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        const found = []
        while (walker.nextNode()) {
          const { textContent, parentElement } = walker.currentNode
          const rect = parentElement?.getBoundingClientRect()
          if (rect && rect.width > 2 && texts.includes(textContent?.trim()) && parentElement?.localName !== 'textarea')
            found.push(`${Math.round(rect.top)} × ${Math.round(rect.height)}`)
        }
        return found
      }
      const look = () => {
        const own = placesOf([wanted])
        const answers = placesOf([reply])
        watched.answered = answers.length > 1
        if (watched.answered) return
        const lines = placesOf(['Wird gesendet …', 'Angekommen, Agent startet …', 'Agent denkt nach …', 'Arbeitet'])
        if (own.length) seen.push({ lines: lines.length, places: [...answers, ...own, ...lines].join(' | ') })
        requestAnimationFrame(look)
      }
      look()
      Object.assign(window, { sending: watched })
    },
    [text, answer]
  )

nordlicht(({ restartAndOpenProject }) => {
  test.describe('Vom Handy aus weiterarbeiten › Eine Session vom Handy starten', () => {
    useStartState()

    // 1. Umgebung öffnen, „Remote Control aktivieren“ → Adresse und Zugangscode im Bedienfeld.
    // 2. Adresse auf dem Handy öffnen, Code eingeben → „Chats“ zeigt Agenten, erneut „Chats“ antippen zeigt die laufenden Sessions; am Rechner steht das Gerät.
    // 3. Ohne Recht → unter den Chats kein Eingabefeld und kein „Senden“.
    // 4. „Sessions starten erlauben“ am Rechner → das Eingabefeld unter den Chats, ohne Neuladen.
    // 5. Auftrag, „Senden“ → die Antwort auf dem Handy.
    //    Noch eine Nachricht → vom Senden bis zur Antwort eine Statuszeile an festem Platz, und nichts Fertiges
    //    bewegt sich (remote-control/217, 218).
    // 6. Session am Rechner öffnen → derselbe Auftrag und dieselbe Antwort; die Handyseite meldete keinen Fehler.
    // 7. „Entfernen“ am Rechner → das Handy fragt nach dem Code, die Antwort ist fort, keine Kopplung auf der Platte.
    test('Die Session vom Handy antwortet dort und steht am Rechner; ohne Kopplung zeigt das Handy nichts mehr', async () => {
      const share = await test.step('„Remote Control aktivieren“: Adresse und Zugangscode stehen da', async () => {
        await restartAndOpenProject(environment)
        const shown = await shareComputer()
        expect(shown.code).not.toBe('')
        return shown
      })

      const phone = await test.step('Adresse auf dem Handy öffnen, Code eingeben: die laufenden Sessions', async () => {
        const paired = await pairPhone(share)
        await expect(byRole('button', new RegExp(sessionTitles.review), paired.page)).toBeVisible()
        await expect(panel()).toContainText('Gekoppelte Geräte')
        return paired
      })

      await test.step('Ohne Recht: kein Eingabefeld unter den Chats', async () => {
        await expect(byRole('textbox', 'Auftrag', phone.page)).not.toBeAttached()
        await expect(byRole('button', 'Senden', phone.page)).not.toBeAttached()
      })

      await test.step('„Sessions starten erlauben“ am Rechner: das Eingabefeld erscheint auf dem Handy von selbst', async () => {
        await allowStarts()
        await expect(byRole('textbox', 'Auftrag', phone.page)).toBeVisible()
      })

      await test.step('Auftrag, „Senden“: die Antwort steht auf dem Handy', async () => {
        await byRole('textbox', 'Auftrag', phone.page).fill(order)
        await byRole('button', 'Senden', phone.page).click()
        // Dieselbe Antwort steht noch einmal in der Ansage für Bildschirmleser.
        await expect(phone.page.getByText(answer).first()).toBeVisible()
        // Dorthin geht der Fokus nur von der Seite aus: ohne Rahmen, auch nach dem Tippen (remote-control/258).
        const title = phone.page.getByRole('heading', { level: 1 })
        const outline = await title.evaluate((heading) => (heading.focus(), getComputedStyle(heading).outlineStyle))
        expect(outline).toBe('none')
      })

      await test.step('Noch eine Nachricht: Bis zur Antwort steht immer eine Statuszeile da, und nichts springt', async () => {
        await watchSending(phone.page, more)
        await byRole('textbox', 'Nachricht', phone.page).fill(more)
        await phone.page.getByRole('button', { name: 'Senden', exact: true }).click()
        const watched = () => phone.page.evaluate(() => Reflect.get(window, 'sending'))
        await expect.poll(async () => (await watched()).answered).toBe(true)
        const { seen } = await watched()
        expect(seen.length).toBeGreaterThan(0)
        expect(new Set(seen.map(({ lines }) => lines)), 'Zeilen unter der Nachricht').toEqual(new Set([1]))
        expect(new Set(seen.map(({ places }) => places)).size, 'Lagen von Antwort, Nachricht und Zeile').toBe(1)
      })

      await test.step('Dieselbe Session steht am Rechner ohne Neuladen und zeigt dieselbe Antwort', async () => {
        await togglePanel()
        await byRole('button', `Session öffnen: ${order}`).click()
        await expect(byRole('article', 'Du').first()).toContainText(order)
        await expect(byRole('article', 'Claude Code').first()).toContainText(answer)
        expect(phone.errors(), 'Fehler auf der Konsole der Handyseite').toEqual([])
      })

      await test.step('„Entfernen“ am Rechner: das Handy fragt nach dem Code und zeigt keinen Verlauf mehr', async () => {
        await togglePanel()
        await byRole('button', 'Entfernen', panel()).click()
        await expect(phone.page.getByLabel('Zugangscode')).toBeVisible()
        await expect(phone.page.getByText(answer)).not.toBeAttached()
        await expect.poll(storedDevices).toEqual([])
        // Gewollt: Der Server lehnt den entfernten Zugang ab, und Chromium schreibt jede Ablehnung auf die Konsole.
        expect(phone.errors().filter((text) => !text.includes('401 (Unauthorized)'))).toEqual([])
      })
    })
  })
})
