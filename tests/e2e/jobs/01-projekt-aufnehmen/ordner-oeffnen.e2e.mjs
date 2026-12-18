// Job 01 „Projekt aufnehmen“, Use Case 1 (job.md). Die Ordnerwahl des Systems und seine Meldungen
// ersetzt der Treiber (`withDialogs`); was Minimap mit dem gewählten Pfad tut, ist echt.
import { join } from 'node:path'
import { projectName } from '../../fixtures/fixtures.mjs'
import { byRole, e2eRoot, expect, expectOnlyWindows, page, test } from '../../support/harness.mjs'
import {
  environmentReady,
  showProjectGrid,
  expectWindows,
  pick,
  project,
  startTitle,
  switchFolder,
  switchToNewWindow,
  withDialogs
} from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, folder } from './ausgangslage.mjs'

const otherName = 'Suedlicht'
const cannotOpen = 'Dieser Ordner lässt sich nicht öffnen.'
const openFolderButton = () => byRole('button', /^Ordner öffnen/)
const notice = (role) => page().getByRole(role).filter({ hasText: cannotOpen })

nordlicht(({ openProject, start, startPage, switchToProjectWindow }) => {
  test.describe('Projekt aufnehmen › Ordner öffnen', () => {
    useStartState({ folders: [otherName] })

    test('Der gewählte Ordner öffnet sich im eigenen Fenster und ersetzt das bisherige', async () => {
      await test.step('Startseite', async () => {
        await startPage()
        await expect(openFolderButton()).toBeVisible()
      })

      await withDialogs(async ({ choose, message }) => {
        await test.step('„Ordner öffnen“, Nordlicht wählen', async () => {
          await pick(choose, project)
          await openFolderButton().click()
          await switchToProjectWindow()
          await expect(byRole('heading', `${projectName} · Dashboard`)).toBeVisible()
        })

        let first
        await test.step('Nur das Fenster Nordlicht ist offen, die Startseite hat sich geschlossen', async () => {
          first = page()
          await expectWindows(projectName)
          expect(start.window.isClosed()).toBe(true)
        })

        await test.step(`Datei → „Ordner öffnen …“, den leeren Ordner ${otherName} wählen`, async () => {
          await pick(choose, folder(otherName))
          await switchFolder().click()
          await switchToNewWindow([first, start.window], environmentReady)
          await showProjectGrid()
          await expect(byRole('heading', 'Noch keine Sessions')).toBeVisible()
        })

        await test.step(`Nur das Fenster ${otherName} ist offen, ohne Meldung des Systems`, async () => {
          await expectWindows(otherName)
          expect(await message.calls()).toEqual([])
        })
      })
    })

    test('Ein fehlender Ordner meldet sich im Fenster, ohne Dialog des Systems, und nichts öffnet sich', async () => {
      const missing = join(e2eRoot, 'gibt-es-nicht')
      await test.step('Startseite', async () => {
        await startPage()
        await expect(openFolderButton()).toBeVisible()
      })

      await withDialogs(async ({ choose, message }) => {
        await test.step('„Ordner öffnen“, einen Ordner wählen, den es nicht mehr gibt', async () => {
          await pick(choose, missing)
          await openFolderButton().click()
          await expect(notice('alert')).toBeVisible()
        })

        await test.step('Nur die Startseite ist offen, ohne Meldung des Systems', async () => {
          await expectWindows(startTitle)
          expect(await message.calls()).toEqual([])
        })

        let first
        await test.step('Nordlicht öffnen', async () => {
          first = await openProject()
          await expect(byRole('button', /^Beendet \(/)).toBeVisible()
        })

        await test.step('Datei → „Ordner öffnen …“, denselben fehlenden Ordner wählen', async () => {
          await pick(choose, missing)
          await switchFolder().click()
          await expect(notice('status')).toBeVisible()
        })

        await test.step('Nur das Fenster Nordlicht ist offen, ohne Meldung des Systems', async () => {
          expectOnlyWindows(first)
          await expectWindows(projectName)
          expect(await message.calls()).toEqual([])
        })
      })
    })
  })
})
