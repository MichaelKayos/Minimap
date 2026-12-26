// Job 18 „Vom Handy aus weiterarbeiten“, Use Case 3 (job.md): Die Freigabe beginnt mit der App (remote-control/78).
// Wartezeiten, Gründe und das Ausschalten dazwischen prüft tests/unit/main/remote-control/launch.test.ts.
import { byRole, expect, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  accessCode,
  environment,
  pairPhone,
  panel,
  shareComputer,
  sharedAddress,
  togglePanel,
  useStartState
} from './ausgangslage.mjs'

nordlicht(({ restartAndOpenProject }) => {
  test.describe('Vom Handy aus weiterarbeiten › Remote Control mit der App einschalten', () => {
    useStartState()

    // 1. Umgebung öffnen, freigeben, Handy koppeln → „Gekoppelte Geräte“.
    // 2. „Beim Start von Minimap aktivieren“ ist aus; anhaken und die App neu starten.
    // 3. Bedienfeld öffnen → Adresse und Gerät stehen da, ohne Klick auf „Aktivieren“ und ohne Zugangscode.
    test('Nach dem Neustart läuft die Freigabe ohne Klick, mit dem gekoppelten Gerät und ohne neuen Code', async () => {
      await test.step('Freigeben und das Handy koppeln', async () => {
        await restartAndOpenProject(environment)
        await pairPhone(await shareComputer())
        await expect(panel()).toContainText('Gekoppelte Geräte')
      })

      await test.step('„Beim Start von Minimap aktivieren“ anhaken und neu starten', async () => {
        const choice = byRole('checkbox', 'Beim Start von Minimap aktivieren', panel())
        await expect(choice).not.toBeChecked()
        await choice.click()
        await expect(choice).toBeChecked()
        await restartAndOpenProject(environment)
      })

      await test.step('Das Bedienfeld zeigt Adresse und Gerät, aber keinen Zugangscode', async () => {
        await togglePanel()
        await expect(sharedAddress()).toBeVisible()
        await expect(panel()).toContainText('Gekoppelte Geräte')
        await expect(accessCode()).not.toBeAttached()
      })
    })
  })
})
