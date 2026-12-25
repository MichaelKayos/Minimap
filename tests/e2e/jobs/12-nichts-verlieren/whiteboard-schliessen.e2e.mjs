// Job 12 „Nichts verlieren“, Use Case 9 (job.md): ein leeres Whiteboard mit Ungespeichertem (app-whiteboards/05).
// Die Datei entsteht im Ordner der Umgebung, den es vorher nicht gibt; das Fenster schließt der Hauptprozess.
import { projectName } from '../../fixtures/fixtures.mjs'
import {
  Key,
  byRole,
  clickClosingWindow,
  expect,
  findAll,
  keys,
  pointer,
  switchTo,
  test
} from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { expectWindows, showStartPage, startTitle } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { read, useStartState } from './ausgangslage.mjs'

const file = 'Whiteboards/Ablauf.canvas'
const whiteboard = () => byRole('region', 'Whiteboard')
const tools = () => byRole('toolbar', 'Whiteboard')
// ohne Namen: Die Striche sind für Vorleser ausgeblendet.
const strokes = () => findAll('.strokes path', whiteboard())
const question = () => byRole('dialog', 'Whiteboard speichern?')
const answer = (label) => byRole('button', label, question())
const savedStrokes = async (path = file) => JSON.parse(await read(path)).metadata.minimap.strokes.length

async function drawStroke(y) {
  await pointer.moveTo(whiteboard(), { x: -120, y })
  await pointer.down()
  await pointer.moveBy(160, 30, { duration: 80 })
  await pointer.up()
}

nordlicht(({ openProject }) => {
  test.describe('Nichts verlieren › Whiteboard mit Ungespeichertem schließen', () => {
    const { cleanUp } = useStartState()

    test('Whiteboard und Fenster fragen; „Speichern“ schreibt in die Datei, „Verwerfen“ lässt sie, wie sie war', async () => {
      let projectWindow
      await test.step('Umgebung Nordlicht öffnen, „Neues Whiteboard“', async () => {
        cleanUp('Whiteboards')
        projectWindow = await openProject()
        await byRole('button', 'Neues Whiteboard').click()
        await expect(whiteboard()).toBeVisible()
      })

      await test.step('Einen Strich ziehen, „Whiteboard schließen“: die Rückfrage', async () => {
        await drawStroke(-60)
        await expect(strokes()).toHaveCount(1)
        await byRole('button', 'Whiteboard schließen').click()
        await expect(question()).toBeVisible()
      })

      await test.step('„Abbrechen“: Die Zeichnung bleibt', async () => {
        await answer('Abbrechen').click()
        await expect(question()).toHaveCount(0)
        await expect(strokes()).toHaveCount(1)
      })

      await test.step('Strg+S, „Ablauf“: gespeichert', async () => {
        await keys([Key.Ctrl, 's'])
        const dialog = byRole('dialog', 'Whiteboard speichern')
        await byRole('textbox', 'Name', dialog).fill('Ablauf')
        await byRole('button', 'Speichern Enter', dialog).click()
        await expect(tools()).toContainText('Gespeichert')
        expect(await savedStrokes()).toBe(1)
      })

      await test.step('Noch ein Strich, Fenster schließen: die Rückfrage', async () => {
        await drawStroke(20)
        await expect(tools()).toContainText('Nicht gespeichert')
        await host.window.close(projectName)
        await expect(question()).toBeVisible()
      })

      await test.step('„Abbrechen“: Fenster und Zeichnung bleiben', async () => {
        await answer('Abbrechen').click()
        await expectWindows(projectName)
        await expect(strokes()).toHaveCount(2)
      })

      await test.step('Startseite in einem zweiten Fenster', async () => {
        await showStartPage()
        await expectWindows(startTitle, projectName)
      })

      await test.step('Fenster der Umgebung schließen, „Verwerfen“', async () => {
        await switchTo(projectWindow)
        await host.window.close(projectName)
        await expect(question()).toBeVisible()
        await clickClosingWindow(answer('Verwerfen'))
        await expectWindows(startTitle)
      })

      await test.step('Die Datei hat den Stand vom Speichern', async () => {
        expect(await savedStrokes()).toBe(1)
      })
    })

    test('„Im Editor öffnen“ speichert zuerst; danach zeigt der Editor dieselbe Zeichnung', async () => {
      const editor = () => byRole('region', 'Entwurf')
      const toEditor = () => byRole('button', 'Im Editor öffnen', tools())
      const nameDialog = () => byRole('dialog', 'Whiteboard speichern')

      await test.step('Umgebung Nordlicht öffnen, „Neues Whiteboard“', async () => {
        cleanUp('Whiteboards')
        await openProject()
        await byRole('button', 'Neues Whiteboard').click()
        await expect(toEditor()).toBeDisabled()
      })

      await test.step('Einen Strich ziehen, „Im Editor öffnen“: der Dialog mit dem Namen', async () => {
        await drawStroke(-60)
        await toEditor().click()
        await expect(nameDialog()).toBeVisible()
      })

      await test.step('Esc: Die Zeichnung bleibt', async () => {
        await keys(Key.Escape)
        await expect(nameDialog()).toHaveCount(0)
        await expect(strokes()).toHaveCount(1)
      })

      await test.step('Noch einmal, „Entwurf“: Die Fläche ist zu, der Editor zeigt den Strich', async () => {
        await toEditor().click()
        await byRole('textbox', 'Name', nameDialog()).fill('Entwurf')
        await byRole('button', 'Speichern Enter', nameDialog()).click()
        await expect(whiteboard()).toHaveCount(0)
        await expect(editor()).toBeVisible()
        // ohne Namen: Die Striche sind für Vorleser ausgeblendet.
        await expect(findAll('.ink-layer path', editor())).toHaveCount(1)
      })

      await test.step('Die Datei hat den Strich', async () => {
        expect(await savedStrokes('Whiteboards/Entwurf.canvas')).toBe(1)
      })
    })
  })
})
