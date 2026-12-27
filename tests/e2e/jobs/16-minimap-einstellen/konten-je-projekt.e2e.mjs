// Job 16 „Minimap einstellen“, Use Case 18 (job.md). Echt sind IPC, Hauptprozess und die Datei der App: Die Auswahl der
// Konten gilt ohne Neustart an der Kachel und im Dialog „Neue Session“. Jeden Startweg prüfen
// tests/unit/main/providers/policy.accounts.test.ts, sessions/account-off.test.ts und sessions/native-account.test.ts.
import { sessionTitles } from '../../fixtures/fixtures.mjs'
import { Key, byRole, expect, inPage, keys, page, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { allSessions } from '../../support/shared.mjs'
import {
  accountFolder,
  group,
  outlineEntry,
  pageHeading,
  settingsButton,
  useAccountState,
  useStartState
} from './ausgangslage.mjs'

const accounts = () => group('Anbieter / Konten')
const choice = (name) => byRole('checkbox', name, accounts())
const dialog = () => byRole('dialog', 'Neue Session')
const tile = () =>
  page()
    .getByRole('main')
    .getByRole('article')
    .filter({ has: byRole('button', `Session öffnen: ${sessionTitles.active}`) })
const off = () => tile().getByText('Konto in diesem Projekt aus', { exact: true })

async function openAccounts() {
  await settingsButton().click()
  await outlineEntry('Anbieter').click()
  await outlineEntry('Konten').click()
  await expect(pageHeading('Anbieter / Konten')).toBeFocused()
}

nordlicht(({ openProject }) => {
  test.describe('Minimap einstellen › Konten für ein Projekt auswählen', () => {
    useStartState()
    useAccountState()

    // 1. Zweites Konto „E2E Arbeit“ eingetragen, Umgebung Nordlicht öffnen, „Nur ausgewählte Konten“ → alle gewählt.
    // 2. „Claude“ abwählen → nur „E2E Arbeit“ gilt.
    // 3. Sessions → die Kachel bleibt und nennt „Konto in diesem Projekt aus“.
    // 4. Dialog „Neue Session“ → das Standardkonto steht als aus da, „Starten“ ist gesperrt.
    // 5. „Nur ausgewählte Konten“ ausschalten → die Kachel nennt den Grund nicht mehr.
    test('Ein abgewähltes Konto startet hier nichts, seine Sessions bleiben sichtbar', async () => {
      await test.step('Beim Einschalten sind alle Konten gewählt', async () => {
        await openProject()
        const added = await inPage(
          (folder) => window.minimap.accounts.add({ provider: 'claude', name: 'E2E Arbeit', folder, create: true }),
          accountFolder
        )
        expect(added).toHaveProperty('account')
        await openAccounts()
        await choice('Nur ausgewählte Konten').click()
        await expect(choice('Claude')).toBeChecked()
        await expect(choice('E2E Arbeit')).toBeChecked()
      })

      await test.step('„Claude“ abwählen', async () => {
        await choice('Claude').click()
        await expect(choice('Claude')).not.toBeChecked()
        await expect(choice('Claude')).toBeEnabled()
      })

      await test.step('Die Session bleibt und nennt den Grund', async () => {
        await allSessions()
        await expect(off()).toBeVisible()
      })

      await test.step('Der Dialog startet nicht im ausgeschalteten Standardkonto', async () => {
        await byRole('button', 'Mit Optionen').click()
        await expect(dialog().getByText('Claude · in diesem Projekt aus').first()).toBeAttached()
        await expect(byRole('button', /^Starten/, dialog())).toBeDisabled()
        await keys(Key.Escape)
        await expect(dialog()).not.toBeAttached()
      })

      await test.step('Ohne Auswahl gelten wieder alle', async () => {
        await openAccounts()
        await choice('Nur ausgewählte Konten').click()
        await expect(choice('Claude')).not.toBeAttached()
        await allSessions()
        await expect(tile()).toBeVisible()
        await expect(off()).not.toBeAttached()
      })
    })
  })
})
