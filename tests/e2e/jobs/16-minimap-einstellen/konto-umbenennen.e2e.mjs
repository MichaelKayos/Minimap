// Job 16 „Minimap einstellen“, Use Case 17 (job.md). Echt sind IPC, Hauptprozess und das Ereignis an das Fenster: Ein
// neuer Name und ein entferntes Konto erreichen die Kacheln ohne Neustart. Regel, Filter und Leseansicht prüfen
// tests/unit/renderer/src/stores/accounts.node.test.ts, SessionTile.test.ts, SessionFilterMenu.test.ts und ReadingView.test.ts.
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
const button = (name) => byRole('button', name, accounts())
const tile = () =>
  page()
    .getByRole('main')
    .getByRole('article')
    .filter({ has: byRole('button', `Session öffnen: ${sessionTitles.active}`) })

async function openAccounts() {
  await settingsButton().click()
  await outlineEntry('Anbieter').click()
  await outlineEntry('Konten').click()
  await expect(pageHeading('Anbieter / Konten')).toBeFocused()
}

nordlicht(({ openProject }) => {
  test.describe('Minimap einstellen › Den Namen eines Kontos an den Sessions sehen', () => {
    useStartState()
    useAccountState()

    // 1. Zweites Konto „E2E Arbeit“ eingetragen, Umgebung Nordlicht öffnen, Sessions → die Kachel nennt „Claude“.
    // 2. Einstellungen › Anbieter › Konten, „Claude“ in „E2E Privat“ umbenennen → die Zeile nennt den neuen Namen.
    // 3. Zurück zu den Sessions → die Kachel nennt „Claude · E2E Privat“.
    // 4. „E2E Arbeit“ entfernen → es bleibt ein Konto.
    // 5. Zurück zu den Sessions → die Kachel nennt nur noch „Claude“.
    test('Der neue Name steht ohne Neustart auf der Kachel und verschwindet mit dem zweiten Konto', async () => {
      await test.step('Mit zwei Konten nennt die Kachel das erste „Claude“', async () => {
        await openProject()
        const added = await inPage(
          (folder) => window.minimap.accounts.add({ provider: 'claude', name: 'E2E Arbeit', folder, create: true }),
          accountFolder
        )
        expect(added).toHaveProperty('account')
        await allSessions()
        await expect(tile().getByText('Claude', { exact: true })).toBeVisible()
      })

      await test.step('Das erste Konto umbenennen', async () => {
        await openAccounts()
        await button('„Claude“ umbenennen').click()
        await expect(byRole('textbox', 'Name', accounts())).toBeFocused()
        await byRole('textbox', 'Name', accounts()).fill('E2E Privat')
        await keys(Key.Enter)
        await expect(button('„E2E Privat“ umbenennen')).toBeVisible()
      })

      await test.step('Die Kachel nennt den neuen Namen', async () => {
        await allSessions()
        await expect(tile().getByText('Claude · E2E Privat', { exact: true })).toBeVisible()
      })

      await test.step('Das zweite Konto entfernen', async () => {
        await openAccounts()
        await button('„E2E Arbeit“ entfernen').click()
        await button('Entfernen').click()
        // Das erste Konto und das von Codex (mehrere-konten/11).
        await expect(accounts().getByRole('listitem')).toHaveCount(2)
      })

      await test.step('Mit einem Konto nennt die Kachel nur den Anbieter', async () => {
        await allSessions()
        await expect(tile().getByText('Claude', { exact: true })).toBeVisible()
        await expect(tile().getByText('E2E Privat')).not.toBeAttached()
      })
    })
  })
})
