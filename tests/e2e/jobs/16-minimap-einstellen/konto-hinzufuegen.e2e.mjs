// Job 16 „Minimap einstellen“, Use Case 15 (job.md). Echt sind IPC und Hauptprozess: der Ordner auf der Platte,
// `accounts.json` und das Standardkonto in den App-Daten. Vorschlag, Gründe je Feld, Umbenennen, Tastatur und Fokus
// prüft tests/unit/renderer/src/components/settings/SettingsAccounts.test.ts.
import { readdir } from 'node:fs/promises'
import { byRole, expect, inPage, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  accountFolder,
  group,
  outlineEntry,
  pageHeading,
  selectNamed,
  settingsButton,
  useAccountState,
  useStartState
} from './ausgangslage.mjs'

const storedFolderAccount = () =>
  inPage(async () => {
    const [accounts, reply] = await Promise.all([
      window.minimap.accounts.list(),
      window.minimap.providers.preferences()
    ])
    return 'value' in reply ? accounts.find(({ id }) => id === reply.value.folderAccount)?.name : undefined
  })

nordlicht(({ openProject }) => {
  test.describe('Minimap einstellen › Ein Konto hinzufügen', () => {
    useStartState()
    useAccountState()

    // 1. Umgebung Nordlicht öffnen, „Einstellungen“, „Anbieter“ › „Konten“ → das erste Konto und das von Codex stehen da, ohne Standardkonto.
    // 2. „Konto hinzufügen …“, Name „E2E Arbeit“ → als Ordner ist „~/.claude-e2e-arbeit“ vorgeschlagen.
    // 3. Einen Ordner eintragen, den es nicht gibt, „Hinzufügen“ → Minimap fragt, ob es ihn leer anlegt.
    // 4. „Anlegen“ → das Konto steht in der Liste, der Ordner ist da und leer.
    // 5. „Standardkonto · Dieser Ordner“ auf „E2E Arbeit“ → gespeichert, ohne Knopf.
    // 6. „Entfernen“, bestätigen → die Zeile ist weg, der Ordner bleibt; „Dieser Ordner“ steht auf „Entferntes Konto“.
    // 7. Dort das Konto für alle Ordner wählen → mit einem Konto gibt es kein Standardkonto mehr zu wählen.
    test('Ein Konto mit neuem Ordner steht in der Liste und lässt sich als Standardkonto wählen; Entfernen lässt den Ordner stehen', async () => {
      const accounts = () => group('Anbieter / Konten')
      // Die letzte Zeile ist immer das eine Konto von Codex (mehrere-konten/11).
      const rows = () => accounts().getByRole('listitem')
      const button = (name) => byRole('button', name, accounts())
      const field = (name) => byRole('textbox', name, accounts())

      await test.step('Einstellungen › Anbieter › Konten', async () => {
        await openProject()
        await settingsButton().click()
        await outlineEntry('Anbieter').click()
        await outlineEntry('Konten').click()
        await expect(pageHeading('Anbieter / Konten')).toBeFocused()
        await expect(rows()).toHaveCount(2)
        await expect(selectNamed('Standardkonto', accounts())).not.toBeAttached()
      })

      await test.step('„Konto hinzufügen …“ schlägt den Ordner nach dem Namen vor', async () => {
        await button('Konto hinzufügen …').click()
        await expect(field('Name')).toBeFocused()
        await field('Name').fill('E2E Arbeit')
        await expect(field('Ordner')).toHaveValue('~/.claude-e2e-arbeit')
      })

      await test.step('Fehlt der Ordner, fragt Minimap nach', async () => {
        await field('Ordner').fill(accountFolder)
        await button('Hinzufügen').click()
        await expect(accounts().getByRole('alert')).toContainText('leer anlegen?')
      })

      await test.step('„Anlegen“ trägt das Konto ein und legt den Ordner leer an', async () => {
        await button('Anlegen').click()
        await expect(rows()).toHaveCount(3)
        await expect(rows().nth(1)).toContainText('E2E Arbeit')
        expect(await readdir(accountFolder)).toEqual([])
      })

      await test.step('Als Standardkonto für diesen Ordner wählen', async () => {
        await selectNamed('Standardkonto\\s*Dieser Ordner', accounts()).selectOption({ label: 'E2E Arbeit' })
        await expect.poll(storedFolderAccount).toBe('E2E Arbeit')
      })

      await test.step('Entfernen nimmt es nur aus Minimap', async () => {
        await button('„E2E Arbeit“ entfernen').click()
        await button('Entfernen').click()
        await expect(rows()).toHaveCount(2)
        expect(await readdir(accountFolder)).toEqual([])
      })

      await test.step('Das entfernte Standardkonto bleibt gewählt, bis der Nutzer ein anderes nimmt', async () => {
        const here = selectNamed('Standardkonto\\s*Dieser Ordner', accounts())
        await expect(here.locator('option:checked')).toHaveText('Entferntes Konto')
        await here.selectOption('')
        await expect(here).not.toBeAttached()
        expect(await storedFolderAccount()).toBeUndefined()
      })
    })
  })
})
