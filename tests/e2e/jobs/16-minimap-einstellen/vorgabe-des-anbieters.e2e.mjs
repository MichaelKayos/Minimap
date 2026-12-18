// Job 16 „Minimap einstellen“, Use Case 2 (job.md). Echt sind IPC und Hauptprozess, die die Vorgabe speichern
// und dem Dialog „Neue Session“ wieder geben; Rückfrage, stale und Tastatur der Gruppe prüft
// tests/unit/renderer/src/components/settings/SettingsProviders.test.ts.
import { Key, byRole, expect, keys, test } from '../../support/harness.mjs'
import { allSessions } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { group, pageHeading, selectNamed, settingsButton, useStartState } from './ausgangslage.mjs'

nordlicht(({ openProject }) => {
  test.describe('Minimap einstellen › Die Vorgabe des Anbieters ändern', () => {
    useStartState()

    // 1. Umgebung Nordlicht öffnen → das Raster „Sessions“.
    // 2. „Einstellungen“ im Ribbon → die Seite Einstellungen mit der Gruppe „Anbieter“.
    // 3. „Für alle Ordner“ auf „Codex · Chat“, „Speichern“ → „Gespeichert“, die Seite bleibt stehen.
    // 4. „Sessions“ im Ribbon → die Seite Sessions, die Einstellungen sind zu.
    // 5. „Mit Optionen“ → der Dialog „Neue Session“ mit Anbieter Codex und Session-Art Chat.
    // 6. Esc → der Dialog ist zu.
    test('Die gespeicherte Vorgabe für alle Ordner steht im Dialog „Neue Session“', async () => {
      const providers = () => group('Anbieter')
      const dialog = () => byRole('dialog', 'Neue Session')

      await test.step('Umgebung Nordlicht öffnen', async () => {
        await openProject()
        await expect(byRole('heading', 'Sessions')).toBeVisible()
      })

      await test.step('„Einstellungen“ im Ribbon', async () => {
        await settingsButton().click()
        await expect(settingsButton()).toHaveAttribute('aria-current', 'page')
        await expect(byRole('heading', 'Anbieter', providers())).toBeVisible()
      })

      await test.step('„Codex · Chat“ für alle Ordner speichern', async () => {
        await selectNamed('Für alle Ordner', providers()).selectOption({ label: 'Codex · Chat' })
        await byRole('button', 'Speichern', providers()).click()
        await expect(providers().getByText('Gespeichert', { exact: true })).toBeVisible()
        await expect(pageHeading()).toBeVisible()
      })

      await test.step('„Sessions“ in der Seitenleiste des Workspace', async () => {
        await allSessions()
        await expect(byRole('heading', 'Sessions')).toBeVisible()
        await expect(pageHeading()).not.toBeAttached()
      })

      await test.step('„Mit Optionen“ zeigt die neue Vorgabe', async () => {
        await byRole('button', 'Mit Optionen').click()
        await expect(dialog()).toBeVisible()
        await expect(selectNamed('Anbieter', dialog())).toHaveValue('codex')
        await expect(selectNamed('Session-Art', dialog())).toHaveValue('native')
      })

      await test.step('Esc schließt den Dialog', async () => {
        await keys(Key.Escape)
        await expect(dialog()).not.toBeAttached()
      })
    })
  })
})
