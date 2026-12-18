// Job 05 „Agenten Kontext geben“, Use Case 4 (job.md). Das Rechtsklick-Menü baut der Hauptprozess;
// der Treiber fängt es ab (`host.contextMenu`). Die Journey endet im Dialog „Neue Session“: Den Start
// mit einem Auftrag prüfen die Journeys zum Start einer Session (Freigabe vom 14. Dezember 2026).
import { byRole, expect, test } from '../../support/harness.mjs'
import { chooseInEntryMenu, menuOf, restoreMenus, sidebarTab } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'

const newSessionWithFile = 'Neue Session mit Datei…'
const picker = () => byRole('dialog', 'Neue Session mit Vorlage')
const newSession = () => byRole('dialog', 'Neue Session')

nordlicht(({ openProject }) => {
  test.describe('Agenten Kontext geben › Neue Session mit Datei starten', () => {
    test.afterEach(() => restoreMenus())

    test('Die Datei steht als @pfad in der ersten Nachricht der neuen Session', async () => {
      await test.step('Umgebung Nordlicht öffnen', async () => {
        await openProject()
        // Die Seitenleiste zeigt, was zuletzt gewählt war; der Explorer steht unter „Dateien“.
        await sidebarTab('explorer').click()
        await expect(byRole('treeitem', 'README.md')).toBeVisible()
      })

      await test.step('Rechtsklick auf README.md', async () => {
        // Der Eintrag ist wählbar, sobald Claude Code bereit ist.
        await expect.poll(() => menuOf(byRole('treeitem', 'README.md'))).toContainEqual([newSessionWithFile, true])
      })

      await test.step(`„${newSessionWithFile}“ wählen`, async () => {
        await chooseInEntryMenu(newSessionWithFile)
        await expect(picker()).toContainText('Mit der Datei README.md')
        await expect(byRole('radio', /^Keine Vorlage/, picker())).toBeChecked()
        await expect(byRole('textbox', 'Prompt', picker())).toHaveValue('@README.md ')
      })

      await test.step('„Recherche ohne Ticket“ wählen', async () => {
        await byRole('radio', /^Recherche ohne Ticket/, picker()).check()
        await expect(byRole('textbox', 'Prompt', picker())).toHaveValue(/^\/research @README\.md\n\n/)
      })

      await test.step('„Weiter“', async () => {
        await byRole('button', /^Weiter/, picker()).click()
        await expect(byRole('textbox', 'Erste Nachricht (optional)', newSession())).toHaveValue(
          /^\/research @README\.md\n\n/
        )
        await expect(byRole('combobox', 'Startordner', newSession())).toBeEnabled()
        await expect(byRole('combobox', 'Modell', newSession())).toBeVisible()
      })
    })
  })
})
