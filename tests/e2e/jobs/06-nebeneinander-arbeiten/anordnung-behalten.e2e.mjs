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
  sidebarTab,
  tabNamed,
  tabNames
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
  gridHeading,
  openWorkspace,
  panesOf,
  remembered,
  removeTickets,
  second,
  sessions,
  settingsFile,
  third,
  ticketWithSession
} from './ausgangslage.mjs'

const dividerAt = async () => Number(await divider().getAttribute('aria-valuenow'))
const sidebarSeparator = () => byRole('separator', 'Breite der Seitenleiste')
const savedWidth = async () => JSON.parse(await readFile(settingsFile, 'utf8').catch(() => '{}')).sidebarWidth
const tileOf = (title) => findAll('article').filter({ has: openTile(title) })
const main = () => byRole('main', 'Hauptbereich')
const backlog = () => byRole('region', 'Feature Backlog', main())
/** Der Name in der Kopfzeile des Bereichs Feature Backlog der Seitenleiste; er zeigt die Übersicht. */
const backlogLink = () =>
  byRole('button', /Feature Backlog$/, byRole('region', 'Feature Backlog', byRole('complementary', 'Seitenleiste')))
const board = () => byRole('region', 'Alpha')
const workspaceTab = (count, of) => tabNamed(`Workspace, ${count} Felder, Tab 1 von ${of}`)

nordlicht(({ openProject, restartAndOpenProject }) => {
  test.describe('Nebeneinander arbeiten › Die Anordnung behalten', () => {
    useStartState()
    test.afterEach(async () => {
      await restoreMenus()
      await removeTickets()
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
        await expect(gridHeading()).toBeVisible()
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

      await test.step('„Gehe zu › Workspace“', async () => {
        await openWorkspace()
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
        await expect(gridHeading()).toBeVisible()
      })

      await test.step('Bereich „Dateien“ ist gewählt, die Seitenleiste hat die neue Breite', async () => {
        await expect(ribbonArea('explorer')).toHaveAttribute('aria-current', 'true')
        await expect(sidebarSeparator()).toHaveAttribute('aria-valuenow', String(widthBefore + 80))
      })

      await test.step('„Gehe zu › Workspace“', async () => {
        await openWorkspace()
        await expect(activeField()).toContainText(note)
      })
    })

    test('Drei Tabs stehen nach dem Neustart in derselben Reihenfolge wieder da, vorn der Workspace mit dem zweiten Feld aktiv', async () => {
      test.setTimeout(120_000)
      const shown = () => fields().filter({ visible: true })
      const workspace = () => tabNamed(/^Workspace, 2 Felder, Tab 1 von 3$/)
      let before

      await test.step(`Umgebung Nordlicht öffnen, README.md und rechts daneben ${note}`, async () => {
        await openProject()
        await sidebarTab('explorer').click()
        await fileRow('README.md').click()
        await menuOf(fileRow(note))
        await chooseInEntryMenu('Rechts daneben öffnen')
        await expect.poll(tabNames).toEqual(['Workspace, 2 Felder, Tab 1 von 1'])
        await expect(activeField()).toContainText(note)
      })

      await test.step(`${second} im losen Tab behalten, ${third} im neuen losen Tab`, async () => {
        await fileRow(second).click()
        await tabNamed(`${second}, loser Tab, Tab 2 von 2`).dblclick()
        await fileRow(third).click()
        await expect.poll(async () => (await tabNames()).length).toBe(3)
      })

      await test.step('Workspace-Tab anklicken; layouts.json hält drei Tabs, den Workspace vorn', async () => {
        await workspace().click()
        await expect(workspace()).toHaveAttribute('aria-selected', 'true')
        before = await tabNames()
        await expect
          .poll(async () => {
            const stored = await remembered()
            return stored && { count: stored.tabs?.length, front: stored.front }
          })
          .toEqual({ count: 3, front: 0 })
      })

      await test.step('App neu starten, Nordlicht öffnen', async () => {
        await restartAndOpenProject()
      })

      await test.step('Dieselben Tabs, derselbe vordere, dieselbe Anordnung und dasselbe aktive Feld', async () => {
        await expect.poll(tabNames).toEqual(before)
        await expect(workspace()).toHaveAttribute('aria-selected', 'true')
        await expect(shown()).toHaveCount(2)
        await expect(shown().nth(0)).toContainText('README.md')
        await expect(editorIn(shown().nth(1))).toHaveValue('notiz')
        await expect(activeField()).toContainText(note)
      })
    })

    // Die Session des Tickets ist „Navigation abstimmen“ aus Nordlicht; sie öffnet als Leseansicht und braucht dich.
    test('Nach Board und Session eines Tickets stehen die drei Felder mit einem Klick auf ihren Tab wieder da', async () => {
      test.setTimeout(120_000)

      await test.step('Ticket „Zwei“ nennt „Navigation abstimmen“, Umgebung Nordlicht öffnen, README.md anklicken', async () => {
        await ticketWithSession(sessions.second.id)
        await openProject()
        await sidebarTab('explorer').click()
        await fileRow('README.md').click()
        await expect.poll(tabNames).toEqual(['README.md, loser Tab, Tab 1 von 1'])
      })

      await test.step(`${note} rechts daneben, ${second} darunter öffnen`, async () => {
        await menuOf(fileRow(note))
        await chooseInEntryMenu('Rechts daneben öffnen')
        await menuOf(fileRow(second))
        await chooseInEntryMenu('Darunter öffnen')
        await expect(fields()).toHaveCount(3)
        await expect.poll(tabNames).toEqual(['Workspace, 3 Felder, Tab 1 von 1'])
      })

      await test.step('Bereich „Feature Backlog“ im Ribbon, Feature Alpha', async () => {
        await ribbonArea('features').click()
        await expect(backlogLink()).toBeVisible()
        if ((await backlogLink().getAttribute('aria-current')) !== 'page') await backlogLink().click()
        await find('button*=Alpha', backlog()).click()
        await expect(board()).toBeVisible()
        // Der Workspace bleibt als eigener Tab stehen, das Board steht im losen Tab rechts daneben.
        await expect
          .poll(tabNames)
          .toEqual(['Workspace, 3 Felder, Tab 1 von 2', expect.stringMatching(/, loser Tab, Tab 2 von 2$/)])
      })

      await test.step('„Session zu #02 öffnen“', async () => {
        await byRole('button', 'Session zu #02 öffnen', board()).click()
        // ohne Namen: Die Leseansicht hat keinen eigenen Namen.
        await expect(find('.reading')).toBeVisible()
        await expect
          .poll(tabNames)
          .toEqual([
            'Workspace, 3 Felder, Tab 1 von 2',
            `${sessions.second.title}, loser Tab, braucht dich, Tab 2 von 2`
          ])
      })

      await test.step('Workspace-Tab anklicken: die drei Felder wie zuvor, ohne Zurück und ohne Umschalter', async () => {
        await workspaceTab(3, 2).click()
        await expect(workspaceTab(3, 2)).toHaveAttribute('aria-selected', 'true')
        await expect(fields()).toHaveCount(3)
        await expect(fields().nth(0)).toContainText('README.md')
        await expect(editorIn(fields().nth(1))).toHaveValue('notiz')
        await expect(fields().nth(2)).toContainText(second)
        await expect(activeField()).toContainText(second)
        // Der lose Tab mit der Session bleibt rechts daneben.
        await expect(tabNamed(`${sessions.second.title}, loser Tab, braucht dich, Tab 2 von 2`)).toHaveAttribute(
          'aria-selected',
          'false'
        )
      })
    })
  })
})
