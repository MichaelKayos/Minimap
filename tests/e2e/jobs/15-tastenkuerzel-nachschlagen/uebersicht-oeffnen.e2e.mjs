// Job 15 „Tastenkürzel nachschlagen“, Use Case 1 (job.md). Echt sind Fenster und Fokus, das Menü des
// Hauptprozesses und die Taste F1 im Fenster (`host.window.pressKey`: erst an die Seite, nur wenn sie sie
// nicht abfängt, ans Menü). Was im Terminal ankommt, steht in der Mitschrift des nachgebauten `claude attach`.
import { projectName } from '../../fixtures/fixtures.mjs'
import { Key, byRole, expect, keys, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { expectFirstFrame } from '../../support/shared.mjs'
import { toggleKeyOverview } from '../../support/system.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  useStartState,
  area,
  filter,
  openTile,
  overview,
  received,
  shortcutViaMenu,
  terminalInput
} from './ausgangslage.mjs'

nordlicht(({ openProject }) => {
  test.describe('Tastenkürzel nachschlagen › Die Übersicht öffnen, wo ich gerade bin', () => {
    const { runInBackground, attachStarted } = useStartState()

    // 1. Umgebung Nordlicht öffnen → das Raster „Sessions“, keine Übersicht.
    // 2. `?` → der Dialog „Tastenkürzel“, der Filter „Kürzel suchen“ hat den Fokus.
    // 3. → die Bereiche „Allgemein“ und „Raster“.
    // 4. `?` noch einmal → „?“ steht im Filter, die Übersicht bleibt offen.
    // 5. Esc → der Filter ist leer, die Übersicht bleibt offen.
    // 6. Esc → die Übersicht ist zu.
    // 7. „Hilfe → Tastenkürzel“ im Menü → die Übersicht ist offen.
    // 8. Cmd+/ bzw. F1 (der Eintrag im Menü) → die Übersicht ist zu.
    test('Die Übersicht nennt die Kürzel im Raster, „Hilfe → Tastenkürzel“ öffnet und das Kürzel schließt sie', async () => {
      await test.step('Umgebung Nordlicht öffnen', async () => {
        await openProject()
        await expect(byRole('heading', 'Sessions')).toBeVisible()
        await expect(overview()).not.toBeAttached()
      })

      await test.step('`?` drücken', async () => {
        await keys('?')
        await expect(overview()).toBeVisible()
        await expect(filter()).toBeFocused()
      })

      await test.step('Die Übersicht nennt die Kürzel im Raster', async () => {
        await expect(area('Allgemein')).toBeVisible()
        await expect(area('Raster')).toBeVisible()
      })

      await test.step('`?` noch einmal: ein Zeichen im Filter', async () => {
        await keys('?')
        await expect(filter()).toHaveValue('?')
        await expect(overview()).toBeVisible()
      })

      await test.step('Esc leert den Filter', async () => {
        await keys(Key.Escape)
        await expect(filter()).toHaveValue('')
        await expect(overview()).toBeVisible()
      })

      await test.step('Esc schließt die Übersicht', async () => {
        await keys(Key.Escape)
        await expect(overview()).not.toBeAttached()
      })

      await test.step('„Hilfe → Tastenkürzel“ im Menü', async () => {
        await host.menu.click(['Hilfe', 'Tastenkürzel'], { window: projectName })
        await expect(overview()).toBeVisible()
      })

      await test.step('Das Kürzel schließt die Übersicht', async () => {
        await shortcutViaMenu()
        await expect(overview()).not.toBeAttached()
      })
    })

    // Das Kürzel drückt `toggleKeyOverview` (tests/e2e/support/system.mjs): unter Windows und Linux eine echte
    // Taste F1, die erst an die Seite geht, xterm.js lässt sie liegen, dann nimmt das Menü sie. Unter macOS
    // erreichen echte Tasten das Menü im Test nicht; dort löst der Eintrag im Menü aus, was Cmd+/ auslöst.
    // 1. Umgebung Nordlicht öffnen, die Session läuft im Hintergrund, Kachel öffnen → das Terminal hat den Fokus.
    // 2. `?` → `?` kommt bei claude an, keine Übersicht.
    // 3. F1 bzw. Cmd+/ → die Übersicht, der Filter hat den Fokus.
    // 4. F1 bzw. Cmd+/ noch einmal → die Übersicht ist zu, der Fokus wieder im Terminal.
    // 5. `x` tippen → bei claude kam nach dem `?` nur das `x` an, nichts von F1.
    test('Aus dem Terminal schaltet das Kürzel die Übersicht um, `?` und alles Weitere bekommt claude', async () => {
      const attachId = 'kuerzel15'

      await test.step('Umgebung Nordlicht öffnen, Kachel der Session öffnen', async () => {
        await runInBackground(attachId)
        await openProject()
        await attachStarted(attachId)
        await openTile().click()
        await expect(terminalInput()).toBeFocused()
        // Erst mit dem ersten Bild geht Getipptes als Taste durch, vorher kommt es als Eingefügtes an.
        await expectFirstFrame()
      })

      await test.step('`?` tippen: claude bekommt es', async () => {
        await keys('?')
        await expect.poll(() => received(attachId)).toBe('?')
        await expect(overview()).not.toBeAttached()
      })

      await test.step('Das Kürzel öffnet die Übersicht', async () => {
        await toggleKeyOverview()
        await expect(overview()).toBeVisible()
        await expect(filter()).toBeFocused()
      })

      await test.step('Das Kürzel noch einmal schließt sie', async () => {
        await toggleKeyOverview()
        await expect(overview()).not.toBeAttached()
        await expect(terminalInput()).toBeFocused()
      })

      await test.step('`x` tippen: nach dem `?` kam nur das `x` bei claude an', async () => {
        await keys('x')
        await expect.poll(() => received(attachId)).toBe('?x')
      })
    })
  })
})
