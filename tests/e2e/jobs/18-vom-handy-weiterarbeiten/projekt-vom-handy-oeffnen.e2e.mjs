// Job 18 „Vom Handy aus weiterarbeiten“, Use Case 4 (job.md): Remote Control auf der Startseite freigeben und das Projekt
// vom Handy öffnen (remote-control/82, 83). Rechte, fehlende Ordner und das Merken der Wahl prüfen
// tests/unit/main/remote-control/projects.test.ts und tests/unit/renderer/src/phone/ProjectSwitch.test.ts.
import { projectName } from '../../fixtures/fixtures.mjs'
import { byRole, expect, find, restartApp, switchTo, test, waitUntil, windows } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { allowStarts, environment, pairPhone, panel, shareComputer, useStartState } from './ausgangslage.mjs'

const order = 'Prüfe die Navigation.'
const answer = 'Antwort aus claude'
/** @param {import('@playwright/test').Locator} projects */
// ohne Namen: Gruppen eines zugeklappten Auswahlfelds gelten Playwright als verborgen.
const closedProjects = (projects) => projects.locator('optgroup')

nordlicht(() => {
  test.describe('Vom Handy aus weiterarbeiten › Ein Projekt vom Handy öffnen', () => {
    useStartState()

    // 1. App neu starten → nur die Startseite; dort „Remote Control aktivieren“ → Adresse und Zugangscode.
    // 2. Handy koppeln, „Sessions starten erlauben“ → „Einstellungen“ auf dem Handy nennen Nordlicht als nicht geöffnet.
    // 3. Nordlicht wählen → am Rechner geht sein Fenster auf, die Startseite bleibt.
    // 4. Auftrag auf dem Handy, „Senden“ → die Antwort; die Session steht im neuen Fenster.
    test('Von der Startseite aus freigegeben: Das Handy öffnet das Projekt und beginnt darin eine Session', async () => {
      const share = await test.step('Auf der Startseite freigeben: Adresse und Zugangscode stehen da', async () => {
        await restartApp(environment)
        await expect(find('h1=Startseite')).toBeVisible()
        const shown = await shareComputer()
        expect(shown.code).not.toBe('')
        return shown
      })

      const { phone, projects } = await test.step('Koppeln und Recht geben: Nordlicht steht zur Wahl', async () => {
        const paired = await pairPhone(share)
        await expect(panel()).toContainText('Gekoppelte Geräte')
        await allowStarts()
        await byRole('button', 'Einstellungen', paired.page).click()
        const choice = byRole('combobox', 'Projekt', paired.page)
        await expect(closedProjects(choice)).toHaveAttribute('label', 'Nicht geöffnet')
        await expect(byRole('option', projectName, closedProjects(choice))).toBeAttached()
        return { phone: paired, projects: choice }
      })

      const project = await test.step('Nordlicht wählen: Sein Fenster geht am Rechner auf', async () => {
        const before = windows()
        await projects.selectOption({ label: projectName })
        const opened = await waitUntil(() => windows().find((window) => !before.includes(window)), {
          timeoutMsg: 'Das Fenster von Nordlicht ging nicht auf.'
        })
        // Projekte früherer Fälle können noch in der Gruppe stehen.
        await expect(byRole('option', projectName, closedProjects(projects))).not.toBeAttached()
        await expect(byRole('option', projectName, projects)).toBeAttached()
        expect(windows()).toHaveLength(2)
        return opened
      })

      await test.step('Auftrag vom Handy: die Antwort dort, die Session im neuen Fenster', async () => {
        await byRole('textbox', 'Auftrag', phone.page).fill(order)
        await byRole('button', 'Senden', phone.page).click()
        await expect(phone.page.getByText(answer).first()).toBeVisible()
        await switchTo(project)
        await expect(byRole('button', `Session öffnen: ${order}`)).toBeVisible()
        expect(phone.errors(), 'Fehler auf der Konsole der Handyseite').toEqual([])
      })
    })
  })
})
