// Job 12 „Nichts verlieren“, Use Case 10 (job.md): das Whiteboard einer Seite über einen Neustart (app-whiteboards/06).
// Die Datei liegt im Ordner der Umgebung und nennt die Seite; der Neustart startet Electron mit demselben Profil.
import { Key, byRole, expect, findAll, keys, pointer, test } from '../../support/harness.mjs'
import { goTo } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { read, useStartState } from './ausgangslage.mjs'

const toggle = () => byRole('button', 'Auf der App zeichnen')
const overApp = () => byRole('region', 'Auf der App zeichnen')
const blank = () => byRole('region', 'Whiteboard')
const tools = () => byRole('toolbar', 'Whiteboard')
const tool = (name) => byRole('button', name, tools())
const note = () => overApp().getByText('Hier weiter')
// ohne Namen: Die Striche sind für Vorleser ausgeblendet.
const strokes = () => findAll('.strokes path', overApp())
/** Die Wege der Striche; ein Pfeil hat seine Spitze im Weg. */
const paths = () => strokes().evaluateAll((found) => found.map((path) => path.getAttribute('d')))

nordlicht(({ openProject, restartAndOpenProject }) => {
  test.describe('Nichts verlieren › Whiteboard einer Seite über einen Neustart', () => {
    const { cleanUp } = useStartState()

    test('Nach dem Neustart steht es beim Einschalten wieder auf seiner Seite; „Whiteboard öffnen“ führt dorthin', async () => {
      test.setTimeout(120_000)
      let title
      let drawn

      await test.step('Umgebung Nordlicht öffnen, Gehe zu › Feature Backlog, „Auf der App zeichnen“', async () => {
        cleanUp('Whiteboards')
        await openProject()
        await goTo('features')
        await toggle().click()
        await expect(overApp()).toBeVisible()
      })

      await test.step('Mit dem Stift einen Strich und mit dem Pfeil einen Pfeil ziehen', async () => {
        for (const { name, y } of [
          { name: 'Stift', y: -60 },
          { name: 'Pfeil', y: 40 }
        ]) {
          await tool(name).click()
          await pointer.moveTo(overApp(), { x: -120, y })
          await pointer.down()
          await pointer.moveBy(160, 40, { duration: 80 })
          await pointer.up()
        }
        drawn = await paths()
        expect(drawn).toHaveLength(2)
      })

      await test.step('Doppelklick, „Hier weiter“', async () => {
        await overApp().dblclick({ position: { x: 300, y: 80 } })
        await keys('Hier weiter')
        await expect(tools()).toContainText('Nicht gespeichert')
      })

      await test.step('Strg+S: ohne Dialog gespeichert, unter dem Namen der Seite', async () => {
        await keys(Key.Ctrl, 's')
        await expect(tools()).toContainText('Gespeichert')
        // ohne Namen: Der Name der Datei steht als Text in der Leiste.
        title = await findAll('.name', tools()).first().textContent()
        const file = JSON.parse(await read(`Whiteboards/${title}.canvas`))
        expect(file.nodes.map(({ text }) => text)).toEqual(['Hier weiter'])
      })

      await test.step('Neu starten, Gehe zu › Feature Backlog, einschalten: Strich, Pfeil und Notiz sind da', async () => {
        await restartAndOpenProject()
        await goTo('features')
        await toggle().click()
        await expect.poll(paths).toEqual(drawn)
        await expect(note()).toBeVisible()
      })

      await test.step('Durch das Whiteboard zu einer anderen Seite: ohne Zeichnung', async () => {
        await goTo('pull-requests')
        await expect(strokes()).toHaveCount(0)
      })

      await test.step('„Whiteboard öffnen“, die Seite suchen und wählen: zurück auf ihr', async () => {
        await tool('Whiteboard öffnen').click()
        const dialog = byRole('dialog', 'Whiteboard öffnen')
        await byRole('searchbox', 'Suchen', dialog).fill(title)
        await dialog.getByRole('button', { name: title }).click()
        await expect(strokes()).toHaveCount(2)
        await expect(note()).toBeVisible()
        await expect(blank()).toHaveCount(0)
      })
    })
  })
})
