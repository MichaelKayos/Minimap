// Job 16 „Minimap einstellen“, Use Case 5 (job.md, erweiterungen/07). Echt sind das Menü des Hauptprozesses (der
// Eintrag „Diagnose › Systemmonitor“ geht aus und an), die Routen der Erweiterung im Hauptprozess und
// `settings.json` über einen Neustart; Liste, Status als Wort und Einstellungen aus dem Schema prüfen
// tests/unit/renderer/src/components/settings/SettingsExtensionsGroup.test.ts und
// tests/unit/renderer/src/components/extensions/SettingsExtensions.test.ts. Den laufenden Turn der Inbox spielt die
// Ersatz-CLI (`INBOX_WAIT` läuft bis zum Stopp, wie in Job 09); Profil und Chat räumt `useInboxTurnState` ab.
import { projectName } from '../../fixtures/fixtures.mjs'
import { byRole, expect, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { showInbox } from '../../support/inbox-fixture.mjs'
import { approveInboxRole } from '../../support/inbox-role.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { group, outlineEntry, settingsButton, useInboxTurnState, useStartState, writeAgent } from './ausgangslage.mjs'

/** Der Schalter des Systemmonitors; sein Name trägt dahinter die Kennung. */
const monitorSwitch = () => byRole('checkbox', /^Systemmonitor/, group('Erweiterungen'))
/** Der Schalter der Inbox. */
const inboxSwitch = () => byRole('checkbox', /^Inbox/, group('Erweiterungen'))
/** Die Rückfrage vor dem Abschalten, wie beim Beenden (erweiterungen/08). */
const switchOffQuestion = () => byRole('alertdialog', '1 Inbox-Turn wird beendet. Inbox abschalten?')
/** Ob „Diagnose › Systemmonitor“ im Menü wählbar ist. */
const menuEnabled = () => host.menu.enabled('system-monitor')

nordlicht(({ openProject, restartAndOpenProject }) => {
  test.describe('Minimap einstellen › Eine Erweiterung abschalten', () => {
    useStartState()

    // 1. Umgebung Nordlicht öffnen, „Einstellungen“ im Ribbon, „Erweiterungen“ in der Gliederung → die Überschrift „Erweiterungen“ hat den Fokus, der Systemmonitor steht als „an“.
    // 2. Den Systemmonitor abhaken → „aus“, „Diagnose › Systemmonitor“ ist im Menü aus.
    // 3. Minimap neu starten, Nordlicht öffnen → der Eintrag im Menü ist weiter aus; in den Einstellungen steht der Systemmonitor als „aus“.
    // 4. Den Systemmonitor anhaken → „an“, der Eintrag im Menü ist wieder wählbar.
    // 5. „Diagnose › Systemmonitor“ → die Seite Systemmonitor.
    test('Abschalten wirkt ohne Neustart, bleibt über einen Neustart, und Einschalten bringt den Systemmonitor zurück', async () => {
      await test.step('Die Erweiterungen in den Einstellungen', async () => {
        await openProject()
        await settingsButton().click()
        await outlineEntry('Erweiterungen').click()
        await expect(byRole('heading', 'Erweiterungen')).toBeFocused()
        await expect(monitorSwitch()).toBeChecked()
        await expect(monitorSwitch()).toHaveAccessibleDescription(/^an · Hauptteil (startbereit|aktiv)$/)
        await expect.poll(menuEnabled).toBe(true)
      })

      await test.step('Den Systemmonitor abhaken', async () => {
        await monitorSwitch().click()
        await expect(monitorSwitch()).not.toBeChecked()
        await expect(monitorSwitch()).toHaveAccessibleDescription('aus')
        await expect.poll(menuEnabled).toBe(false)
      })

      await test.step('Minimap neu starten', async () => {
        await restartAndOpenProject()
        await expect.poll(menuEnabled).toBe(false)
        await settingsButton().click()
        await outlineEntry('Erweiterungen').click()
        await expect(monitorSwitch()).not.toBeChecked()
        await expect(monitorSwitch()).toHaveAccessibleDescription('aus')
      })

      await test.step('Den Systemmonitor anhaken', async () => {
        await monitorSwitch().click()
        await expect(monitorSwitch()).toBeChecked()
        await expect(monitorSwitch()).toHaveAccessibleDescription(/^an · Hauptteil (startbereit|aktiv)$/)
        await expect.poll(menuEnabled).toBe(true)
      })

      await test.step('„Diagnose › Systemmonitor“ öffnet die Seite', async () => {
        await host.menu.clickId('system-monitor', { window: projectName })
        await expect(byRole('heading', 'Systemmonitor')).toBeVisible()
      })
    })
  })

  test.describe('Minimap einstellen › Eine Erweiterung mit laufender Arbeit abschalten', () => {
    useStartState()
    useInboxTurnState()

    // 1. Umgebung Nordlicht öffnen, Inbox, Rolle „E2E Abschalten“ freigeben, „Neue Unterhaltung“ mit „INBOX_WAIT“ → die Zustellung ist in Arbeit.
    // 2. „Einstellungen“, „Erweiterungen“, die Inbox abhaken → die Rückfrage „1 Inbox-Turn wird beendet. Inbox abschalten?“.
    // 3. „Abbrechen“ → die Inbox bleibt „an“.
    // 4. Die Inbox abhaken, „Inbox abschalten“ → „aus“.
    test('Laufen Turns der Inbox, fragt das Abschalten wie das Beenden; „Abbrechen“ lässt sie an', async () => {
      await test.step('Ein Turn der Inbox läuft', async () => {
        await writeAgent('e2e-abschalten', 'E2E Abschalten')
        await openProject()
        await showInbox()
        await expect(byRole('button', 'Rollen prüfen')).toBeVisible()
        await approveInboxRole('e2e-abschalten')
        await byRole('button', 'Neue Unterhaltung').click()
        const dialog = byRole('dialog', 'Neue Unterhaltung')
        await dialog.getByRole('checkbox', { name: /E2E Abschalten/ }).check()
        await dialog.getByRole('textbox').first().fill('INBOX_WAIT')
        await byRole('button', 'Senden', dialog).click()
        await expect(byRole('button', /^an E2E Abschalten/)).toContainText('in Arbeit')
      })

      await test.step('Die Inbox abhaken: Rückfrage wie beim Beenden', async () => {
        await settingsButton().click()
        await outlineEntry('Erweiterungen').click()
        await inboxSwitch().click()
        await expect(switchOffQuestion()).toBeVisible()
      })

      await test.step('„Abbrechen“: Die Inbox bleibt an', async () => {
        await byRole('button', /^Abbrechen/, switchOffQuestion()).click()
        await expect(switchOffQuestion()).toHaveCount(0)
        await expect(inboxSwitch()).toBeChecked()
        await expect(inboxSwitch()).toHaveAccessibleDescription('an · Hauptteil aktiv')
      })

      await test.step('„Inbox abschalten“: Sie ist aus', async () => {
        await inboxSwitch().click()
        await byRole('button', 'Inbox abschalten', switchOffQuestion()).click()
        await expect(inboxSwitch()).not.toBeChecked()
        await expect(inboxSwitch()).toHaveAccessibleDescription('aus')
      })
    })
  })
})
