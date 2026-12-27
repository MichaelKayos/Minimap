// Job 12 „Nichts verlieren“, Use Case 4 (job.md), M15 Ticket 53. Der Arbeitsstand liegt im Bestand
// des Profils (`work-contexts.sqlite`); der Neustart startet Electron mit demselben Profil. Der Name
// trägt die Zeit des Laufs, damit ein Stand aus einem früheren Fall derselben Datei nicht stört.
import { byRole, expect, find, keys, test } from '../../support/harness.mjs'
import { goTo, ribbonArea } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'

const name = `Ribbon prüfen ${Date.now()}`
const confirmed = 'Ribbon in beiden Breiten prüfen'
const drafted = 'Noch offen: englische Texte'
// Ohne gewählte Vorlage legt „Anlegen“ eine Feature-Entwicklung an; Einträge gehen ins Ziel (Ticket 54).
const entry = (index) => byRole('textbox', `Ziel und Beschreibung, Eintrag ${index}`)
const addEntry = () => byRole('button', 'Eintrag in Ziel und Beschreibung')
// Der Inhalt steht lesbar da; der Stift öffnet den Abschnitt zum Bearbeiten (Clickdummy).
const editGoal = () => byRole('button', 'Ziel und Beschreibung bearbeiten')
// ohne Namen: das Zustandswort steht als Text in der Kopfzeile des Editors
const status = () => find('.work-context-editor .meta')
const sidebarList = () => byRole('list', 'Arbeitsstände des Projekts')

nordlicht(({ openProject, restartAndOpenProject }) => {
  test.describe('Nichts verlieren › Arbeitsstand über einen Neustart', () => {
    /*
     * 1. Umgebung Nordlicht öffnen, Gehe zu › Arbeitsstände → Bereich gewählt, Überschrift „Arbeitsstände“.
     * 2. Plus „Arbeitsstand anlegen“, Namen eingeben, „Anlegen“ → der Editor mit dem Namen als Überschrift.
     * 3. Ziel mit dem Stift öffnen, „Eintrag hinzufügen“, Text tippen → „Entwurf gesichert“.
     * 4. „Bestätigen“ → „Bestätigt · Version 2“.
     * 5. Noch einen Eintrag tippen, nicht bestätigen → „Entwurf gesichert“.
     * 6. App neu starten, Nordlicht öffnen, Gehe zu › Arbeitsstände → der Stand steht in der Liste, mit „Aktiv“.
     * 7. Den Stand öffnen → bestätigter Text und Entwurf sind da (der Entwurf hält das Ziel offen), der Zustand nennt den Entwurf.
     */
    test('Bestätigter Inhalt und offener Entwurf stehen nach dem Neustart wieder im Editor', async () => {
      test.setTimeout(120_000)

      await test.step('Nordlicht öffnen, Gehe zu › Arbeitsstände', async () => {
        await openProject()
        // „Gehe zu“ statt Klick im Ribbon: Wäre der Bereich aus einem früheren Fall gemerkt, klappte der Klick ein.
        await goTo('workContexts')
        await expect(ribbonArea('workContexts')).toHaveAttribute('aria-current', 'true')
        await expect(byRole('heading', 'Arbeitsstände')).toBeVisible()
      })

      await test.step('Arbeitsstand mit Namen anlegen', async () => {
        await byRole('button', 'Arbeitsstand anlegen').click()
        await byRole('textbox', 'Name des Arbeitsstands').fill(name)
        await byRole('button', 'Anlegen').click()
        await expect(byRole('heading', name)).toBeVisible()
      })

      await test.step('Eintrag hinzufügen und tippen: als Entwurf gesichert', async () => {
        await editGoal().click()
        await addEntry().click()
        await entry(1).click()
        await keys(confirmed)
        await expect(status()).toContainText('Entwurf gesichert')
      })

      await test.step('„Bestätigen“: eine neue Version', async () => {
        await byRole('button', 'Bestätigen').click()
        await expect(status()).toContainText('Bestätigt · Version 2')
      })

      await test.step('Noch einen Eintrag tippen, nicht bestätigen', async () => {
        await addEntry().click()
        await entry(2).click()
        await keys(drafted)
        await expect(status()).toContainText('Entwurf gesichert')
      })

      await test.step('Neu starten: der Stand steht in der Liste mit Zustand als Wort', async () => {
        await restartAndOpenProject()
        await goTo('workContexts')
        await expect(ribbonArea('workContexts')).toHaveAttribute('aria-current', 'true')
        const row = sidebarList().getByRole('listitem').filter({ hasText: name })
        await expect(row).toContainText('Aktiv')
        await row.click()
      })

      await test.step('Bestätigter Text und Entwurf sind wieder da', async () => {
        await expect(byRole('heading', name)).toBeVisible()
        await expect(entry(1)).toHaveValue(confirmed)
        await expect(entry(2)).toHaveValue(drafted)
        await expect(status()).toContainText('Entwurf gesichert')
      })
    })
  })
})
