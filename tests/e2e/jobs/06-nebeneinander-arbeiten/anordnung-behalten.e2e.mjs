// Job 06 „Nebeneinander arbeiten“, Use Case 4 (job.md). Menü, Kontextmenü und Schließen des Fensters
// kommen über den Hauptprozess (`host.*`); der Neustart startet Electron mit demselben Profil.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName } from '../../fixtures/fixtures.mjs'
import { Key, byRole, expect, exists, find, findAll, inPage, keys, pointer, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import {
  backToGrid,
  chooseInEntryMenu,
  goTo,
  menuOf,
  project,
  restoreMenus,
  ribbonArea,
  sidebarTab
} from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  activeField,
  askDialog,
  useStartState,
  divider,
  editorIn,
  fields,
  fileRow,
  note,
  openTile,
  openWorkspace,
  panesOf,
  remembered,
  sessions,
  settingsFile
} from './ausgangslage.mjs'

const dividerAt = async () => Number(await divider().getAttribute('aria-valuenow'))
const sidebarSeparator = () => byRole('separator', 'Breite der Seitenleiste')
const savedWidth = async () => JSON.parse(await readFile(settingsFile, 'utf8').catch(() => '{}')).sidebarWidth
const tileOf = (title) => findAll('article').filter({ has: openTile(title) })

nordlicht(({ openProject, restartAndOpenProject }) => {
  test.describe('Nebeneinander arbeiten › Die Anordnung behalten', () => {
    useStartState()
    test.afterEach(async () => {
      await restoreMenus()
      // Die Breite der Seitenleiste bleibt im Profil: Enter am Trenner stellt die Voreinstellung wieder her.
      if (await exists(sidebarSeparator()).catch(() => false)) {
        await sidebarSeparator().focus()
        await keys(Key.Enter)
      }
    })

    test('Felder, Teiler und Ungespeichertes stehen nach dem Raster unverändert wieder da', async () => {
      test.setTimeout(120_000)
      let dividerBefore

      await test.step('Umgebung Nordlicht öffnen, README.md anklicken', async () => {
        await openProject()
        await sidebarTab('explorer').click()
        await fileRow('README.md').click()
        await expect(fields()).toHaveCount(1)
      })

      await test.step(`Rechtsklick auf ${note}, „Rechts daneben öffnen“`, async () => {
        await menuOf(fileRow(note))
        await chooseInEntryMenu('Rechts daneben öffnen')
        await expect(editorIn(fields().nth(1))).toHaveValue('notiz')
      })

      await test.step('„ neu“ ans Ende tippen', async () => {
        await editorIn(fields().nth(1)).click()
        await inPage(() => {
          // ohne Namen: Die Schreibmarke setzt nur das DOM-Element in inPage, dort gibt es kein byRole.
          const field = document.querySelector('section.active textarea')
          field.setSelectionRange(field.value.length, field.value.length)
        })
        await keys(' neu')
        // ohne Namen: Das Zeichen für Ungespeichertes hat keinen eigenen Namen.
        await expect(find('.file-label .dirty', fields().nth(1))).toBeVisible()
      })

      await test.step('Teiler zwei Schritte nach rechts', async () => {
        await divider().focus()
        await keys(Key.ArrowRight, Key.ArrowRight)
        await expect.poll(dividerAt).toBeGreaterThan(50)
        dividerBefore = await dividerAt()
      })

      await test.step('Linkes Feld anklicken', async () => {
        await fields().nth(0).click()
        await expect(activeField()).toContainText('README.md')
      })

      await test.step('Zurück zum Raster', async () => {
        await backToGrid()
        await expect(askDialog()).not.toBeAttached()
        // ohne Namen: Die Miniatur im Knopf ist ein Bild ohne Namen, ihre Felder Rechtecke.
        await expect(find('svg.mini-layout', openWorkspace()).locator('rect')).toHaveCount(2)
      })

      await test.step('layouts.json: zwei Dateien mit relativem Pfad, das linke Feld aktiv, nichts Ungespeichertes', async () => {
        await expect
          .poll(async () => {
            const stored = await remembered()
            return (
              stored && {
                active: stored.active,
                panes: panesOf(stored.root),
                unsaved: /neu/.test(JSON.stringify(stored))
              }
            )
          })
          .toEqual({
            active: 0,
            panes: [
              { kind: 'file', path: 'README.md' },
              { kind: 'file', path: note }
            ],
            unsaved: false
          })
      })

      await test.step('Fenster schließen, „Abbrechen“', async () => {
        await host.window.close(projectName)
        await expect(askDialog()).toContainText('ungespeicherte Änderungen')
        await byRole('button', 'Abbrechen', askDialog()).click()
        await expect(askDialog()).not.toBeAttached()
      })

      await test.step('„Workspace öffnen“', async () => {
        await openWorkspace().click()
        await expect(editorIn(fields().nth(1))).toHaveValue('notiz neu')
        await expect.poll(dividerAt).toBe(dividerBefore)
      })

      await test.step('Rechtes Feld anklicken, Datei › Speichern', async () => {
        await editorIn(fields().nth(1)).click()
        await host.menu.click(['Datei', 'Speichern'], { window: projectName })
        await expect.poll(() => readFile(join(project, note), 'utf8')).toBe('notiz neu')
      })
    })

    test('Anordnung, Breite und Reiter der Seitenleiste stehen nach dem Neustart wieder da', async () => {
      test.setTimeout(120_000)
      let widthBefore

      await test.step('Umgebung Nordlicht öffnen, Kachel „Navigation abstimmen“', async () => {
        await openProject()
        await openTile(sessions.second.title).click()
        // ohne Namen: Die Leseansicht hat keinen eigenen Namen.
        await expect(find('.reading')).toBeVisible()
      })

      await test.step('Gehe zu › Rechts teilen', async () => {
        await goTo('splitRight')
        await expect(byRole('heading', 'Leeres Feld', fields().nth(1))).toBeVisible()
      })

      await test.step(`„Datei wählen“, ${note}`, async () => {
        await byRole('button', 'Datei wählen', fields().nth(1)).click()
        await keys(note)
        await findAll('[role="option"]').filter({ hasText: note }).first().click()
        await expect(editorIn(fields().nth(1))).toHaveValue('notiz')
      })

      await test.step('Bereich „Dateien“ im Ribbon, Seitenleiste 80 px breiter ziehen', async () => {
        await sidebarTab('explorer').click()
        widthBefore = Number(await sidebarSeparator().getAttribute('aria-valuenow'))
        await pointer.moveTo(sidebarSeparator())
        await pointer.down()
        await pointer.moveBy(40, 0, { duration: 100 })
        await pointer.moveBy(40, 0, { duration: 100 })
        await pointer.up()
        await expect.poll(savedWidth).toBe(widthBefore + 80)
      })

      await test.step('Zurück zum Raster', async () => {
        await backToGrid()
        await expect(tileOf(sessions.second.title)).toContainText('in der Anordnung')
      })

      await test.step('layouts.json: zwei Felder, das rechte aktiv', async () => {
        await expect
          .poll(async () => {
            const stored = await remembered()
            return stored && { active: stored.active, count: panesOf(stored.root).length }
          })
          .toEqual({ active: 1, count: 2 })
      })

      await test.step('App neu starten, Nordlicht öffnen', async () => {
        await restartAndOpenProject()
        await expect(openWorkspace()).toBeVisible()
      })

      await test.step('Bereich „Dateien“ ist gewählt, die Seitenleiste hat die neue Breite', async () => {
        await expect(ribbonArea('explorer')).toHaveAttribute('aria-current', 'true')
        await expect(sidebarSeparator()).toHaveAttribute('aria-valuenow', String(widthBefore + 80))
      })

      await test.step('„Workspace öffnen“', async () => {
        await openWorkspace().click()
        await expect(activeField()).toContainText(note)
      })
    })
  })
})
