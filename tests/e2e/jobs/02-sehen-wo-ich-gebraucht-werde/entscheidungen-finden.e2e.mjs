// Job 02 „Sehen, wo ich gebraucht werde“, Use Case 7 (job.md, agent-driven-interactions/07). Die Fragen kommen aus
// `interactions.json` im Profil über Hauptprozess und IPC ins Fenster; „Gehe zu → Nächste Entscheidung“ geht über das
// Menü des Hauptprozesses. Abschnitte, Filter, Zähler und Fokus im Einzelnen prüfen decision-list.node.test.ts,
// DecisionsList.test.ts und use-decision-entry.test.ts. Die Einstellung aus Ticket 10 braucht die Liste nicht: Sie
// zeigt gespeicherte Fragen auch ohne MCP-Server für Läufe.
import { sessionTitles } from '../../fixtures/fixtures.mjs'
import { byRole, expect, page, restartApp, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { removeDecisions, seedDecisions, useStartState } from './ausgangslage.mjs'

const main = () => page().getByRole('main')
const decisionsButton = () => byRole('button', /^Entscheidungen/, main())
const list = () => byRole('navigation', 'Fragen', main())
const section = (name) =>
  list()
    .locator('section')
    .filter({ has: page().getByRole('heading', { name }) })
// Alle Einträge mit diesem Titel (`byRole` nähme nur den ersten): Gleiche Fragen zweier Sessions zählen doppelt.
const entry = (title) => list().getByRole('button', { name: new RegExp(`^${title}`) })
const sessionLink = (name) => byRole('button', `Zur Session ${name}`, list())
const search = () => byRole('searchbox', 'Suche', main())

nordlicht(({ restartAndOpenProject }) => {
  test.describe('Sehen, wo ich gebraucht werde › Offene Entscheidungen finden', () => {
    useStartState()
    test.beforeAll(seedDecisions)
    test.afterAll(async () => {
      await removeDecisions()
      // Der Speicher hält die gelesenen Fragen bis zum Ende der App; die nächsten Fälle sollen keine sehen.
      await restartApp()
    })

    test('Die nächste Entscheidung öffnet sich per „Gehe zu“; die Liste trennt gleiche Fragen nach Session', async () => {
      await test.step('Nordlicht öffnen: über dem Raster „Entscheidungen · 2 offen“, Quiz und Information zählen nicht', async () => {
        await restartAndOpenProject()
        await expect(decisionsButton()).toHaveText('Entscheidungen · 2 offen')
      })

      await test.step('„Gehe zu → Nächste Entscheidung“: Seite „Entscheidungen“ mit der ersten offenen Frage', async () => {
        await host.menu.clickIdOnPage('next-decision', page())
        await expect(byRole('heading', 'Entscheidungen', main())).toBeVisible()
        await expect(list().locator('[aria-current="true"]')).toHaveCount(1)
      })

      await test.step('Liste: zweimal „Navigation vergleichen“ unter „Offen“, je mit ihrer Session', async () => {
        await expect(section('Offen').getByRole('listitem')).toHaveCount(2)
        await expect(sessionLink(sessionTitles.review)).toBeVisible()
        await expect(sessionLink(sessionTitles.active)).toBeVisible()
        await expect(section('Lernen und prüfen')).toContainText('Quiz Grundlagen')
        await expect(section('Informationen')).toContainText('Projektüberblick')
      })

      await test.step('Suche nach der laufenden Session: nur ihre Entscheidung und ihr Quiz', async () => {
        await search().fill(sessionTitles.active)
        await expect(entry('Navigation vergleichen')).toHaveCount(1)
        await expect(entry('Quiz Grundlagen')).toBeVisible()
        await expect(section('Informationen')).toHaveCount(0)
      })

      await test.step('Suche ohne Treffer: „Filter löschen“ bringt alle zurück', async () => {
        await search().fill('gibt es nicht')
        await expect(main()).toContainText('Keine Treffer')
        await byRole('button', 'Filter löschen', main()).click()
        await expect(entry('Navigation vergleichen')).toHaveCount(2)
      })

      await test.step('„Komponenten“ und zurück: dieselbe Frage bleibt gewählt', async () => {
        const chosen = await list().locator('[aria-current="true"]').getAttribute('data-interaction')
        await byRole('button', 'Komponenten', main()).click()
        await expect(byRole('heading', 'Komponenten', main())).toBeFocused()
        await byRole('button', 'Zu den Entscheidungen', main()).click()
        await expect(list().locator('[aria-current="true"]')).toHaveAttribute('data-interaction', chosen ?? '')
      })

      await test.step('Sessionname anklicken: die Session der Frage öffnet sich', async () => {
        await sessionLink(sessionTitles.review).click()
        await expect(byRole('heading', sessionTitles.review, main())).toBeVisible()
      })
    })
  })
})
