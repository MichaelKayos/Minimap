// Job 06 „Nebeneinander arbeiten“, Use Case 1 (job.md). Die Session hängt am nachgebauten `claude attach`
// (tests/e2e/fixtures/terminal-fixture.cjs), die Shell ist `tests/e2e/fixtures/fake-shell.cjs`.
import { byRole, expect, find, inPage, keys, page, pointer, releaseInput, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { backToGrid, expectFirstFrame, sidebarTab } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  activeField,
  useStartState,
  contentBox,
  divider,
  dragToEdge,
  fields,
  fileRow,
  openTile,
  gridHeading,
  openWorkspace,
  received,
  sessions,
  terminalInput,
  zonePreview
} from './ausgangslage.mjs'

// ohne Namen: Das Feld einer Shell hat keinen Namen, nur ihr Terminal.
const shellPane = () => find('.shell-pane')
/** Der Puffer des Terminals der Shell; umbrochene Zeilen wieder als eine. */
const shellText = () =>
  inPage(() => {
    // ohne Namen: Der Puffer von xterm hängt an einem Element ohne Namen.
    const buffer = document.querySelector('.shell-terminal .host')?.minimapTerminal?.buffer.active
    if (!buffer) return ''
    let text = ''
    for (let row = 0; row < buffer.length; row += 1) {
      const line = buffer.getLine(row)
      text += `${line?.isWrapped ? '' : '\n'}${line?.translateToString(true) ?? ''}`
    }
    return text
  })
const dividerAt = async () => Number(await divider().getAttribute('aria-valuenow'))

nordlicht(({ openProject }) => {
  test.describe('Nebeneinander arbeiten › Datei neben ein Terminal ziehen', () => {
    const { runInBackground, attachStarted } = useStartState()

    test('README.md steht neben der Session, und nur die aktive Hälfte bekommt die Tastatur', async () => {
      test.setTimeout(120_000)
      const attachId = 'neben06'
      let dividerBefore

      await test.step('Umgebung Nordlicht öffnen, Kachel „Startseite entwerfen“ öffnen', async () => {
        await runInBackground({ first: attachId })
        await openProject()
        // Die Seitenleiste zeigt, was zuletzt gewählt war; der Explorer steht unter „Dateien“.
        await sidebarTab('explorer').click()
        await attachStarted(attachId)
        await openTile(sessions.first.title).click()
        await expect(terminalInput()).toBeAttached()
      })

      await test.step('README.md an den rechten Rand ziehen und halten', async () => {
        await dragToEdge(fileRow('README.md'), 'right')
        await expect(zonePreview('right')).toContainText('Rechts öffnen')
      })

      await test.step('Loslassen, „abc“ tippen', async () => {
        await releaseInput()
        await expect(fields()).toHaveCount(2)
        await keys('abc')
        await expect(activeField()).toContainText('README.md')
      })

      await test.step('Ins Terminal klicken', async () => {
        await terminalInput().click({ force: true })
        await expect(terminalInput()).toBeFocused()
        await expectFirstFrame()
      })

      await test.step('„x“ tippen', async () => {
        await keys('x')
        await expect.poll(() => received(attachId)).toBe('x')
      })

      await test.step('Teiler nach links ziehen', async () => {
        const content = await contentBox()
        await pointer.moveTo(divider())
        await pointer.down()
        await pointer.moveBy(-10, 0)
        await pointer.move(content.x + content.width * 0.35, content.y + content.height / 2)
        await pointer.up()
        await expect.poll(dividerAt).toBeLessThan(45)
        await expect(terminalInput()).toBeFocused()
        await expectFirstFrame()
        dividerBefore = await dividerAt()
      })

      await test.step('„w“ tippen', async () => {
        await keys('w')
        await expect.poll(() => received(attachId)).toBe('xw')
      })

      await test.step('Zurück zum Raster', async () => {
        await backToGrid()
        await expect(gridHeading()).toBeVisible()
      })

      await test.step('„Gehe zu › Workspace“', async () => {
        await openWorkspace()
        await expect(fields()).toHaveCount(2)
        await expect.poll(dividerAt).toBe(dividerBefore)
      })

      await test.step('Mitschrift: genau „xw“, kein Pfad', async () => {
        expect(await received(attachId)).toBe('xw')
      })
    })

    test('README.md öffnet sich am Rand einer Shell daneben, die Shell bekommt nichts', async () => {
      test.setTimeout(120_000)

      await test.step('Umgebung Nordlicht öffnen, Neues Terminal', async () => {
        await openProject()
        await sidebarTab('explorer').click()
        await host.menu.clickIdOnPage('new-terminal', page())
        await expect.poll(shellText).toContain('fake$')
      })

      await test.step('README.md an den rechten Rand der Shell ziehen und halten', async () => {
        await dragToEdge(fileRow('README.md'), 'right')
        await expect(zonePreview('right')).toContainText('Rechts öffnen')
      })

      await test.step('Loslassen', async () => {
        await releaseInput()
        await expect(fields().nth(1)).toContainText('README.md')
      })

      await test.step('Ins Terminal der Shell klicken, „Pfad?“ tippen', async () => {
        await byRole('textbox', 'Terminal input', shellPane()).click({ force: true })
        await keys('Pfad?')
        await expect.poll(shellText).toContain('fake$ Pfad?')
      })
    })
  })
})
