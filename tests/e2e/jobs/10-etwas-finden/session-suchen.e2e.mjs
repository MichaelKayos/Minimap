// Job 10 „Etwas finden“, Use Case 2 (job.md). „Gehe zu › Sessions“ läuft über das Menü der App im
// Hauptprozess; die Session öffnet sich mit dem nachgebauten `claude attach` (terminal-fixture.cjs).
import { rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Key, byRole, e2eRoot, expect, inPage, keys, pause, test } from '../../support/harness.mjs'
import { goTo, ribbonArea, sidebarTab } from '../../support/shared.mjs'
import { primaryKey } from '../../support/system.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, searchDialog, searchField, searchTab, selectedHit, sessionTitle } from './ausgangslage.mjs'

const attachId = 'suche10b'
const row = (title) => byRole('treeitem', new RegExp(`^${title}, `))
/** Der Fokus steht im Session-Baum (der Baum selbst oder eine Zeile darin). */
const focusInSessionTree = () =>
  // ohne Namen: Der Fokus wird in inPage am DOM geprüft, die ID trennt die Bereiche.
  inPage(() => !!document.activeElement?.closest('#sidebar-panel-sessions [role="tree"]'))

nordlicht(({ openProject }) => {
  test.describe('Etwas finden › Eine Session aus der Seitenleiste suchen', () => {
    const { runInBackground, attachStarted } = useStartState()

    test('Die gesuchte Session öffnet sich im Vollbild und ist im Baum markiert', async () => {
      test.setTimeout(120_000)
      await test.step('Umgebung Nordlicht öffnen, Dateien', async () => {
        await runInBackground(attachId)
        await openProject()
        await sidebarTab('explorer').click()
        await attachStarted(attachId)
        await expect(byRole('treeitem', 'README.md')).toBeVisible()
      })

      await test.step('Strg+F im Raster: die Suche mit dem Reiter „Sessions“', async () => {
        await byRole('heading', 'Sessions').click()
        await keys(primaryKey, 'f')
        await expect(searchTab('Sessions')).toHaveAttribute('aria-selected', 'true')
      })

      await test.step('Esc: die Suche schließt, die Seitenleiste bleibt bei Dateien', async () => {
        await keys(Key.Escape)
        await expect(searchDialog()).not.toBeAttached()
        await expect(ribbonArea('explorer')).toHaveAttribute('aria-current', 'true')
      })

      await test.step('Gehe zu › Sessions: der Fokus im Session-Baum', async () => {
        await goTo('sessions')
        await expect.poll(focusInSessionTree).toBe(true)
      })

      await test.step('`/` im Baum: die Suche mit dem Reiter „Sessions“', async () => {
        await keys('/')
        await expect(searchTab('Sessions')).toHaveAttribute('aria-selected', 'true')
      })

      await test.step('Esc: der Fokus kehrt in den Session-Baum zurück', async () => {
        await keys(Key.Escape)
        await expect(searchDialog()).not.toBeAttached()
        await expect.poll(focusInSessionTree).toBe(true)
      })

      await test.step('`/` und „startseite“: die Session ist markiert', async () => {
        await keys('/')
        await expect(searchField()).toBeFocused()
        await keys('startseite')
        await expect(selectedHit(new RegExp(`^${sessionTitle}`))).toBeVisible()
      })

      await test.step('Enter: das Terminal der Session im Vollbild', async () => {
        await keys(Key.Enter)
        await expect(byRole('textbox', 'Terminal input')).toBeAttached()
      })

      await test.step('Im Baum ist die offene Session markiert', async () => {
        await expect(row(sessionTitle)).toHaveAttribute('aria-current', 'true')
      })
    })

    // Übernommen aus dem alten Fall 05b-raster-anhaengen-und-last (Feinschliff 25, suche/07, testing/54). Das
    // nachgebaute `attach` für `zoegert…` schickt kein Bild, bis es `eingabe-<attachId>-los` gibt (terminal-fixture.cjs).
    test('Hängt das Terminal hinter der offenen Suche fertig an, bleibt die Tastatur in der Suche', async () => {
      const held = 'zoegert10'
      const release = join(e2eRoot, `eingabe-${held}-los`)
      try {
        await test.step('Umgebung Nordlicht öffnen, „Startseite entwerfen“ hängt an und wartet auf ihr Bild', async () => {
          await runInBackground(held)
          await openProject()
          await attachStarted(held)
          await expect(byRole('button', `Session öffnen: ${sessionTitle}`)).toBeVisible()
        })

        await test.step('Kachel öffnen: im Vollbild die Schritte des Aufbaus, noch kein Terminal', async () => {
          await byRole('button', `Session öffnen: ${sessionTitle}`).click()
          await expect(byRole('list', 'Aufbau der Session')).toBeVisible()
        })

        await test.step('Strg+F: die Suche mit dem Reiter „Sessions“, das Feld hat die Tastatur', async () => {
          await keys(primaryKey, 'f')
          await expect(searchField()).toBeFocused()
          await expect(searchTab('Sessions')).toHaveAttribute('aria-selected', 'true')
        })

        await test.step('Das Anhängen endet: das Terminal steht hinter der Suche', async () => {
          await writeFile(release, '')
          await expect(byRole('list', 'Aufbau der Session')).not.toBeAttached({ timeout: 20_000 })
          await expect(byRole('textbox', 'Terminal input')).toBeAttached()
        })

        await test.step('Die Tastatur bleibt im Feld der Suche', async () => {
          // Ein Takt für das Aktivieren des Terminals nach dem ersten Bild.
          await pause(300)
          await expect(searchField()).toBeFocused()
        })
      } finally {
        await rm(release, { force: true })
      }
    })
  })
})
