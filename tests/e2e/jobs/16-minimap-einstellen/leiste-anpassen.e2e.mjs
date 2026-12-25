// Job 16 „Minimap einstellen“, Use Case 3 (job.md). Echt sind das Ziehen im Fenster und `settings.json` über
// einen Neustart; Menü, Tastatur und Lücken beim Ziehen prüft
// tests/unit/renderer/src/components/frame/AppRibbon.customise.test.ts, Haken und Pfeile unter „Ribbon“ in den
// Einstellungen tests/unit/renderer/src/components/settings/SettingsGeneralSection.test.ts.
import { byRole, expect, restartApp, test } from '../../support/harness.mjs'
import { ribbonArea } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { group, settingsButton, useStartState } from './ausgangslage.mjs'

/** Die Knöpfe im Ribbon in ihrer Reihenfolge, Import & Sync, Einstellungen und Ausklappen am Ende. */
const buttons = () => byRole('navigation', 'Bereiche').getByRole('button')

nordlicht(({ openProject }) => {
  test.describe('Minimap einstellen › Die Leiste anpassen', () => {
    useStartState()

    // 1. Umgebung Nordlicht öffnen → das Ribbon beginnt mit Workspace.
    // 2. „Studio“ vor „Workspace“ ziehen → Studio steht zuoberst, Workspace darunter.
    // 3. Rechtsklick auf „Inbox“, „Ausblenden“ → Inbox fehlt im Ribbon.
    // 4. Minimap neu starten, Nordlicht öffnen → Studio steht zuoberst, Inbox fehlt.
    // 5. „Einstellungen“, „Inbox“ anhaken → Inbox steht wieder im Ribbon.
    // 6. „Workspace nach oben“ unter „Ribbon“ → Workspace steht wieder zuoberst, Studio darunter.
    test('Gezogene Reihenfolge und ausgeblendeter Bereich gelten nach dem Neustart', async () => {
      await test.step('Umgebung Nordlicht öffnen', async () => {
        await openProject()
        await expect(buttons().first()).toHaveAccessibleName(/^Workspace/)
        // Zwölf Bereiche einschließlich Projektkarte, Whiteboards und Azure DevOps, dazu Import & Sync, Einstellungen und Ausklappen.
        await expect(buttons()).toHaveCount(15)
        await expect(ribbonArea('projectMap')).toHaveAccessibleName('Projektkarte')
        await expect(ribbonArea('pull-requests')).toBeAttached()
        await expect(buttons().nth(12)).toHaveAccessibleName('Import & Sync')
      })

      await test.step('„Studio“ vor „Workspace“ ziehen', async () => {
        // Die obere Hälfte des Ziels heißt davor.
        await ribbonArea('studio').dragTo(ribbonArea('workspace'), { targetPosition: { x: 16, y: 6 } })
        await expect(buttons().first()).toHaveAccessibleName(/^Studio/)
        await expect(buttons().nth(1)).toHaveAccessibleName(/^Workspace/)
      })

      await test.step('„Inbox“ ausblenden', async () => {
        await ribbonArea('inbox').click({ button: 'right' })
        await byRole('menuitem', 'Ausblenden').click()
        await expect(ribbonArea('inbox')).not.toBeAttached()
      })

      await test.step('Minimap neu starten', async () => {
        await restartApp()
        await openProject()
        await expect(buttons().first()).toHaveAccessibleName(/^Studio/)
        await expect(ribbonArea('inbox')).not.toBeAttached()
      })

      await test.step('„Inbox“ in den Einstellungen anhaken', async () => {
        await settingsButton().click()
        const inbox = byRole('checkbox', 'Inbox', group('Allgemein'))
        await expect(inbox).not.toBeChecked()
        await inbox.click()
        await expect(inbox).toBeChecked()
        await expect(ribbonArea('inbox')).toBeVisible()
      })

      await test.step('„Workspace nach oben“ in den Einstellungen', async () => {
        await byRole('button', 'Workspace nach oben', group('Allgemein')).click()
        await expect(buttons().first()).toHaveAccessibleName(/^Workspace/)
        await expect(buttons().nth(1)).toHaveAccessibleName(/^Studio/)
      })
    })
  })
})
