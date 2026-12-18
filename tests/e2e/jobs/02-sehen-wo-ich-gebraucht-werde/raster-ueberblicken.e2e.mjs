// Job 02 „Sehen, wo ich gebraucht werde“, Use Case 1 (job.md). Status und Reihenfolge kommen aus
// `agents.json` und den Transkripten von Nordlicht, über Hauptprozess und IPC.
import { projectName, sessionTitles } from '../../fixtures/fixtures.mjs'
import { Key, byRole, expect, find, findAll, inPage, innerText, keys, page, test } from '../../support/harness.mjs'
import { assetShot, projectCard, readmeShot, windowTitles, sidebarTab } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, background, sessionId } from './ausgangslage.mjs'

const question = 'Sollen angeheftete Projekte zuerst erscheinen?'
const tile = (title) => byRole('button', `Session öffnen: ${title}`)
const tileArticle = (title) => findAll('article').filter({ has: tile(title) })
/** Ein Zähler über dem Raster, am Wort seines Status erkannt („braucht dich“, „frei“). */
const counter = (word) => byRole('button', new RegExp(`\\d+ ${word}`), byRole('list', 'Sessions je Status'))
// ohne Namen: Das Terminal einer Kachel hat keinen zugänglichen Namen; `.waiting` trägt es, bis sein Bild steht.
const tileTerminal = (title) => find('.host:not(.waiting)', tileArticle(title))

nordlicht(({ openProject, startPage }) => {
  test.describe('Sehen, wo ich gebraucht werde › Im Raster sehen, welche Session mich braucht', () => {
    const { run } = useStartState()

    test('Die wartende Session steht vorn im Raster und zeigt geöffnet ihre Frage', async () => {
      await test.step('Startseite: Nordlicht braucht dich', async () => {
        await startPage()
        await expect(page().getByText('1 Ordner braucht dich', { exact: true })).toBeVisible()
        await assetShot('startseite')
        if (process.env.MINIMAP_E2E_SCREENSHOTS) {
          // Der temporäre Pfad kann den lokalen Benutzernamen enthalten.
          await inPage((name) => {
            // ohne Namen: Der Pfad wird in inPage am DOM verborgen, dort gibt es kein byRole.
            const path = [...document.querySelectorAll('.card .path')].find((el) => el.textContent.endsWith(name))
            if (!path) throw new Error('Pfad der Beispielumgebung fehlt.')
            path.textContent = `/Projekte/${name}`
          }, projectName)
          await readmeShot('startseite')
        }
      })

      await test.step('Karte Nordlicht zeigt drei Sessions', async () => {
        await expect(projectCard()).toContainText('3 Sessions', innerText)
      })

      await test.step('Karte anklicken: Nordlicht im eigenen Fenster, die Startseite ist zu', async () => {
        await openProject()
        // Das README-Bild zeigt den Explorer; der Bereich bleibt je Ordner im Profil.
        await sidebarTab('explorer').click()
        await expect.poll(windowTitles).toEqual([projectName])
      })

      await test.step('Über dem Raster: 1 braucht dich, 1 läuft, nichts Beendetes', async () => {
        await expect(byRole('list', 'Sessions je Status')).toHaveText(
          /^(?!.*beendet).*1 braucht dich.*1 läuft/s,
          innerText
        )
      })

      await test.step('Die wartende Kachel steht vorn, die beendete fehlt', async () => {
        await expect
          .poll(() => findAll('main h2').allInnerTexts())
          .toEqual([sessionTitles.review, sessionTitles.active])
        await readmeShot('session-raster')
      })

      await test.step('Die beendete steht hinter „Beendet (1)“', async () => {
        await expect(byRole('button', /^Beendet \(1\)/)).toBeEnabled()
      })

      await test.step('Wartende Kachel öffnen: ihre Frage steht am Ende des Verlaufs', async () => {
        await tile(sessionTitles.review).click()
        await expect(page().getByLabel('Verlauf', { exact: true })).toContainText(question, innerText)
      })
    })

    test('Ein Zähler filtert das Raster per Tastatur, die ausgeblendete Kachel behält ihr Terminal', async () => {
      const finished = sessionTitles.finished

      await test.step('„Startseite entwerfen“ läuft im Hintergrund; Umgebung Nordlicht öffnen', async () => {
        await run(background(sessionId(3), 'filter02'))
        await openProject()
        await expect(tileTerminal(finished)).toBeAttached()
      })

      await test.step('Über dem Raster: 1 braucht dich, 1 frei; drei Kacheln', async () => {
        await expect(counter('frei')).toContainText('1 frei', innerText)
        await expect(counter('braucht dich')).toContainText('1 braucht dich', innerText)
        for (const title of [sessionTitles.review, sessionTitles.active, finished])
          await expect(tile(title)).toBeVisible()
        await tileTerminal(finished).evaluate((host) => (host.dataset.e2e = 'gleich'))
      })

      await test.step('Fokus auf „braucht dich“, Enter: nur die wartende Kachel', async () => {
        await counter('braucht dich').focus()
        await keys(Key.Enter)
        await expect(counter('braucht dich')).toHaveAttribute('aria-pressed', 'true')
        await expect(tile(sessionTitles.review)).toBeVisible()
        await expect(tile(finished)).toBeHidden()
        await expect(tile(sessionTitles.active)).toBeHidden()
      })

      await test.step('Leertaste: der Filter ist aufgehoben, alle drei Kacheln', async () => {
        await keys(Key.Space)
        await expect(counter('braucht dich')).toHaveAttribute('aria-pressed', 'false')
        for (const title of [sessionTitles.review, sessionTitles.active, finished])
          await expect(tile(title)).toBeVisible()
      })

      await test.step('Die Kachel „Startseite entwerfen“ zeigt dasselbe Terminal wie vor dem Filter', async () => {
        // ohne Namen: Die Markierung aus Schritt 2 steht nur am Element des Terminals.
        await expect(find('.host[data-e2e="gleich"]', tileArticle(finished))).toBeAttached()
      })
    })
  })
})
