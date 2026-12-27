// Job 16 „Minimap einstellen“, Use Case 2 (job.md). Echt sind IPC und Hauptprozess, die die Vorgabe sofort speichern
// und dem Dialog „Neue Session“ wieder geben; Frist, Rückfrage, stale und Tastatur des Abschnitts prüft
// tests/unit/renderer/src/components/settings/SettingsProviderDefaults.test.ts.
import { Key, byRole, expect, inPage, keys, test, waitUntil } from '../../support/harness.mjs'
import { allSessions } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { group, outlineEntry, pageHeading, selectNamed, settingsButton, useStartState } from './ausgangslage.mjs'

/** Die gespeicherte Vorgabe für alle Ordner, wie der Hauptprozess sie hält. */
const storedPrimary = () =>
  inPage(async () => {
    const reply = await window.minimap.providers.preferences()
    return 'value' in reply ? reply.value.primary : undefined
  })

nordlicht(({ openProject }) => {
  test.describe('Minimap einstellen › Die Vorgabe des Anbieters ändern', () => {
    useStartState()

    // 1. Umgebung Nordlicht öffnen → das Raster „Sessions“.
    // 2. „Einstellungen“ im Ribbon, „Anbieter“ in der Gliederung → die Seite Einstellungen mit dem Abschnitt „Anbieter / Vorgaben“.
    // 3. „Standard-Anbieter · Alle Ordner“ auf „Codex · Chat“ → kurz danach gespeichert, ohne Knopf, die Seite bleibt stehen.
    // 4. „Sessions“ im Ribbon → die Seite Sessions, die Einstellungen sind zu.
    // 5. „Mit Optionen“ → der Dialog „Neue Session“ mit Anbieter Codex und Session-Art Chat.
    // 6. Esc → der Dialog ist zu.
    test('Die gespeicherte Vorgabe für alle Ordner steht im Dialog „Neue Session“', async () => {
      const providers = () => group('Anbieter / Vorgaben')
      const dialog = () => byRole('dialog', 'Neue Session')

      await test.step('Umgebung Nordlicht öffnen', async () => {
        await openProject()
        await expect(byRole('heading', 'Sessions')).toBeVisible()
      })

      await test.step('„Einstellungen“ im Ribbon, „Anbieter“ in der Gliederung', async () => {
        await settingsButton().click()
        await expect(settingsButton()).toHaveAttribute('aria-current', 'page')
        await outlineEntry('Anbieter').click()
        await expect(pageHeading('Anbieter / Vorgaben')).toBeFocused()
      })

      await test.step('„Codex · Chat“ als Standard-Anbieter für alle Ordner', async () => {
        await selectNamed('Standard-Anbieter\\s*Alle Ordner', providers()).selectOption({ label: 'Codex · Chat' })
        await waitUntil(
          async () => {
            const primary = await storedPrimary()
            return primary?.instanceId === 'codex' && primary.kind === 'native'
          },
          { timeoutMsg: 'Die Vorgabe „Codex · Chat“ wurde nicht gespeichert' }
        )
        await expect(byRole('button', 'Speichern', providers())).not.toBeAttached()
        await expect(pageHeading('Anbieter / Vorgaben')).toBeVisible()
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
