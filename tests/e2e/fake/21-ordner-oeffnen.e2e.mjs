import { mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName } from '../fixtures/fixtures.mjs'
import { expect, expectOnlyWindows, find, innerText, test } from '../support/harness.mjs'
import {
  project,
  explorerRow,
  switchFolder,
  openFolder,
  startTitle,
  expectWindows,
  switchToNewWindow,
  environmentReady,
  showStartPage,
  withDialogs,
  pick,
  assetShot
} from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject, start, startPage, switchToProjectWindow }) => {
  test.describe('Ordner öffnen und wechseln', () => {
    const otherName = 'Suedlicht'
    const other = join(process.env.MINIMAP_E2E_ROOT, otherName)

    test.beforeAll(() => mkdir(other, { recursive: true }))
    // Alle Fälle hier beginnen auf der Startseite.
    test.beforeEach(() => startPage())

    test('öffnet nach der Ordnerwahl die Umgebung und schließt die Startseite', async () => {
      await withDialogs(async ({ choose, message }) => {
        await pick(choose, project)
        await openFolder().click()
        await switchToProjectWindow()
        expect(await message.calls()).toEqual([])
      })
    })

    test('zeigt „Dieser Ordner lässt sich nicht öffnen.“ im Fenster und ohne System-Dialog, auf der Startseite wie in der Umgebung', async () => {
      const missing = join(process.env.MINIMAP_E2E_ROOT, 'gibt-es-nicht')
      const cannotOpen = 'Dieser Ordner lässt sich nicht öffnen.'
      await withDialogs(async ({ choose, message }) => {
        await pick(choose, missing)
        await openFolder().click()
        // Als Hinweis auf der Startseite, nicht als Dialog des Systems (Feinschliff 16, U8).
        await expect(find('.start .window-notice')).toContainText(cannotOpen, innerText)
        expect(await message.calls()).toEqual([])
        await expectWindows(startTitle)

        const first = await openProject()
        await pick(choose, missing)
        await switchFolder().click()
        await expect(find('.operation-stack .window-notice')).toContainText(cannotOpen, innerText)
        expect(await message.calls()).toEqual([])
        expectOnlyWindows(first)
        await expectWindows(projectName)
      })
    })

    test('wechselt den Ordner ohne Rückfrage und schließt das alte Fenster', async () => {
      const first = await openProject()
      await withDialogs(async ({ choose, message }) => {
        await pick(choose, other)
        await switchFolder().click()
        await switchToNewWindow([first, start.window], environmentReady)
        await expectWindows(otherName)
        expect(await message.calls()).toEqual([])
      })
    })

    test('sagt in einem leeren Ordner den nächsten Schritt, auch im Explorer', async () => {
      const emptyName = 'Leerlicht'
      const empty = join(process.env.MINIMAP_E2E_ROOT, emptyName)
      await mkdir(join(empty, 'leer'), { recursive: true })
      try {
        await withDialogs(async ({ choose }) => {
          await pick(choose, empty)
          await openFolder().click()
          await switchToNewWindow([start.window], environmentReady)
        })
        // Ohne Sessions: kein Zähler, sondern was als Nächstes geht (L7, U4).
        await expect(find('.empty-raster h2')).toHaveText('Noch keine Sessions', innerText)
        await expect(find('.empty-raster p')).toHaveText(
          'Schickst du eine Session im Terminal mit /bg in den Hintergrund, erscheint sie hier von selbst.',
          innerText
        )
        await expect(find('.empty-raster p code')).toHaveText('/bg', innerText)
        await expect(find('[aria-label="Sessions je Status"]')).not.toBeAttached()
        await explorerRow('leer').click()
        await expect(find('span=Ordner ist leer', find('.row.note'))).toBeVisible()
        await assetShot('ordner-leer')
        start.window = await showStartPage()
        await find(`button[aria-label="${emptyName} aus der Liste entfernen"]`).click()
        await expect(find(`button*=${emptyName}`)).not.toBeAttached()
      } finally {
        await rm(empty, { recursive: true, force: true })
      }
    })
  })
})
