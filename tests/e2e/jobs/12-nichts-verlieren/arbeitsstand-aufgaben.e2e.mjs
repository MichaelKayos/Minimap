// Job 12 „Nichts verlieren“, Use Case 5 (job.md), M15 Ticket 54 (Clickdummy Weg 01, D42). Ein Stand
// aus einer Vorlage, die erste Aufgabe aus dem rechten Bereich, dann ein Neustart mit demselben Profil.
// Der Name trägt die Zeit des Laufs, damit ein Stand aus einem früheren Fall derselben Datei nicht stört.
import { byRole, expect, test } from '../../support/harness.mjs'
import { goTo } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'

const name = `Export reparieren ${Date.now()}`
const task = 'Regressionstest ergänzen'
const brief = () => byRole('region', name)
const sidebarList = () => byRole('list', 'Arbeitsstände des Projekts')
const rightToggle = () => byRole('button', 'Rechte Seitenleiste')

/** Öffnet den rechten Bereich, falls er zu ist. */
async function openRight() {
  if ((await rightToggle().getAttribute('aria-expanded')) !== 'true') await rightToggle().click()
  await expect(rightToggle()).toHaveAttribute('aria-expanded', 'true')
}

nordlicht(({ openProject, restartAndOpenProject }) => {
  test.describe('Nichts verlieren › Aufgaben eines Arbeitsstands', () => {
    /*
     * 1. Nordlicht öffnen, Gehe zu › Arbeitsstände, „Arbeitsstand anlegen“, Namen, Vorlage „Bugfix“ und Ziel → Editor.
     * 2. Rechten Bereich öffnen → „Noch keine Aufgaben“, kein Balken.
     * 3. „Aufgabe anlegen“, Beschreibung, Priorität P1, „Aufgabe anlegen“ → „0 von 1 erledigt“, Balken, „P1“.
     * 4. Neu starten, den Stand öffnen → Zähler und Priorität stehen wieder rechts; das Ziel im Editor.
     */
    test('Die erste Aufgabe aus dem rechten Bereich zählt und bleibt über den Neustart', async () => {
      test.setTimeout(120_000)

      await test.step('Stand aus der Vorlage „Bugfix“ mit Ziel anlegen', async () => {
        await openProject()
        await goTo('workContexts')
        await byRole('button', 'Arbeitsstand anlegen').click()
        await byRole('textbox', 'Name des Arbeitsstands').fill(name)
        await byRole('combobox', 'Vorlage').selectOption('bugfix')
        await byRole('textbox', 'Ziel und Beschreibung').fill('Export bricht bei leeren Abschnitten ab')
        await byRole('button', 'Anlegen').click()
        await expect(byRole('heading', name)).toBeVisible()
        await expect(byRole('heading', 'Blocker und Risiken')).toBeVisible()
      })

      await test.step('Rechts: „Noch keine Aufgaben“ ohne Balken', async () => {
        await openRight()
        await expect(brief()).toContainText('Noch keine Aufgaben')
        await expect(brief().getByRole('progressbar')).toHaveCount(0)
      })

      await test.step('Erste Aufgabe mit Priorität anlegen: Zähler und Balken', async () => {
        await byRole('button', 'Aufgabe anlegen', brief()).click()
        await byRole('textbox', 'Beschreibung', brief()).fill(task)
        await byRole('combobox', 'Priorität', brief()).selectOption('1')
        await byRole('button', 'Aufgabe anlegen', brief()).click()
        await expect(brief()).toContainText('0 von 1 erledigt')
        await expect(brief().getByRole('progressbar')).toHaveCount(1)
        await expect(brief()).toContainText('P1')
        await expect(brief()).toContainText(task)
      })

      await test.step('Neu starten: Aufgabe, Priorität und Zähler sind wieder da', async () => {
        await restartAndOpenProject()
        await goTo('workContexts')
        await sidebarList().getByRole('listitem').filter({ hasText: name }).click()
        await expect(byRole('heading', name)).toBeVisible()
        await openRight()
        await expect(brief()).toContainText('0 von 1 erledigt')
        await expect(brief()).toContainText('P1')
        // Ohne Entwurf steht das Ziel lesbar im Abschnitt (Clickdummy), nicht als Textfeld.
        await expect(byRole('region', 'Ziel und Beschreibung')).toContainText('Export bricht bei leeren Abschnitten ab')
      })
    })
  })
})
