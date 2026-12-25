// Job 16 „Minimap einstellen“, Use Case 7 (job.md, erweiterungen/12). Echt sind der Erweiterungs-Host als eigener
// Prozess (`utilityProcess`), der Haupt-Teil der Probe aus den Nutzerdaten (fixtures/erweiterungen/absturz-probe),
// der Absturz des Hosts, sein einmaliger Neustart und der Schalter `--safe-mode` beim Start. Aufsicht, Neustart,
// Endlosschleife und Schuld prüfen tests/unit/main/ipc/plugins/extension-host.test.ts, den Host selbst
// tests/unit/extension-host/run.test.ts, Hinweis, Wort und Zeile tests/unit/renderer/src/stores/user-extensions.node.test.ts,
// tests/unit/renderer/src/components/frame/EnvironmentStatusBar.test.ts und
// tests/unit/renderer/src/components/settings/SettingsExtensionsGroup.test.ts.
import { cp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { byRole, e2eRoot, expect, page, restartApp, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { expectMainError } from '../../support/logged-errors.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { group, outlineEntry, settingsButton, useStartState } from './ausgangslage.mjs'

const probe = fileURLToPath(new URL('../../../../fixtures/erweiterungen/absturz-probe', import.meta.url))
const userExtensions = join(e2eRoot, 'profile', 'extensions')

// ohne Namen: Die Zeile der Liste hat keine Rolle mit Namen; sie trägt die Kennung als `data-extension`.
const row = () => group('Erweiterungen').locator('[data-origin="user"] [data-extension="absturz-probe"]')
const crashNotice = '„Absturz-Probe“ ist abgestürzt und wurde abgeschaltet'
/** Ein Hinweis des Fensters mit diesem Text (`role="status"`; sein Name kommt nicht aus dem Inhalt). */
const notice = (text) => page().getByRole('status').filter({ hasText: text })

async function openExtensions() {
  await settingsButton().click()
  await outlineEntry('Erweiterungen').click()
  await expect(byRole('heading', 'Erweiterungen')).toBeFocused()
}

nordlicht(({ openProject, restartAndOpenProject }) => {
  test.describe('Minimap einstellen › Eine Erweiterung stürzt ab', () => {
    useStartState()
    test.afterEach(async () => {
      await rm(userExtensions, { recursive: true, force: true })
    })

    // 1. Nordlicht öffnen, die Probe in die Nutzerdaten legen, „Einstellungen“, „Erweiterungen“ → der Host startet ihren Haupt-Teil gleich (sie wartet auf `environment.opened`, und Nordlicht ist schon offen, erweiterungen/19), sie stürzt ab, der Host startet einmal neu und sie gleich wieder (sie lief vorher), sie stürzt wieder ab.
    // 2. → ein leiser Hinweis „„Absturz-Probe“ ist abgestürzt und wurde abgeschaltet“ ohne Aktion; die Probe steht als „fehlgeschlagen · abgestürzt“.
    // 3. „Dokumente“ in der Gliederung → das Fenster ist bedienbar, die Überschrift „Dokumente“ hat den Fokus.
    // 4. Minimap mit --safe-mode neu starten, Nordlicht öffnen → in der Statusleiste „ohne Erweiterungen“, einmal der Hinweis „Gestartet ohne Erweiterungen von Nutzern“; „Hilfe › Ohne Erweiterungen neu starten“ steht im Menü.
    // 5. „Einstellungen“, „Erweiterungen“ → die Zeile „Abgesicherter Start“ mit „Normal neu starten“, die Probe steht als „aus“.
    test('Nach dem zweiten Absturz ist die Probe mit Grund abgeschaltet, das Fenster bleibt bedienbar, der abgesicherte Start lässt sie aus', async () => {
      // Gewollt: Die Probe bringt den Erweiterungs-Host zum Absturz, er endet mit Code 3 (testarchitektur/75).
      expectMainError({ operation: 'Erweiterungs-Host beendet', message: 'Code 3' })
      await test.step('Nordlicht öffnen, die Probe kommt dazu', async () => {
        await openProject()
        await cp(probe, join(userExtensions, 'absturz-probe'), { recursive: true })
        await openExtensions()
      })

      await test.step('Zwei Abstürze: leiser Hinweis ohne Knopf, Zustand mit Grund', async () => {
        // Zwei Starts des Hosts mit Absturz ohne weiteres Zutun: Nordlicht ist offen, und nach dem ersten lief sie
        // schon (erweiterungen/19). Unter Last dauern zwei Starts des Hosts.
        await expect(notice(crashNotice)).toBeVisible({ timeout: 30_000 })
        // Ohne Aktion: nur „Schließen“ wie jeder Hinweis.
        await expect(notice(crashNotice).getByRole('button')).toHaveText(['Schließen'])
        await expect(row()).toContainText('fehlgeschlagen · abgestürzt')
      })

      await test.step('Das Fenster bleibt bedienbar', async () => {
        await outlineEntry('Dokumente').click()
        await expect(byRole('heading', 'Dokumente')).toBeFocused()
      })

      await test.step('Abgesicherter Start über den Schalter', async () => {
        await restartAndOpenProject({ args: ['--safe-mode'] })
        // Das leise Wort der Statusleiste, als sichtbarer Text.
        await expect(page().getByText('ohne Erweiterungen', { exact: true })).toBeVisible()
        await expect(notice('Gestartet ohne Erweiterungen von Nutzern')).toHaveCount(1)
        await expect.poll(() => host.menu.enabled('restart-without-extensions')).toBe(true)
      })

      await test.step('Die Gruppe sagt es und bietet „Normal neu starten“', async () => {
        await openExtensions()
        const line = notice('Abgesicherter Start')
        await expect(line).toBeVisible()
        await expect(byRole('button', 'Normal neu starten', line)).toBeVisible()
        await expect(row()).toContainText('aus')
      })

      await test.step('Wieder normal starten', async () => {
        // Abgeschaltet ist die Probe nur im Speicher: Ohne sie, sonst stürzte der Host nach dem Neustart wieder ab,
        // auch noch während des nächsten Falls.
        await rm(userExtensions, { recursive: true, force: true })
        await restartApp()
      })
    })
  })
})
