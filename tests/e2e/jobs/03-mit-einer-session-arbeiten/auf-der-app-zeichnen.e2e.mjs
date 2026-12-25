// Job 03 „Mit einer Session arbeiten“, Use Case 14 (job.md): das Whiteboard über der App (app-whiteboards/02 bis 04).
// Die Session hängt am nachgebauten `claude attach` (tests/e2e/fixtures/terminal-fixture.cjs); seine Mitschrift zeigt,
// was von Maus und Tastatur unter dem Whiteboard ankam.
import { Key, byRole, expect, findAll, keys, pointer, test } from '../../support/harness.mjs'
import { backToGrid } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  useStartState,
  openTile,
  received,
  sessionPane,
  startSteps,
  sessionTitle,
  terminalInput,
  terminalText
} from './ausgangslage.mjs'

const toggle = () => byRole('button', 'Auf der App zeichnen')
const whiteboard = () => byRole('region', 'Auf der App zeichnen')
const tool = (name) => byRole('button', name, byRole('toolbar', 'Whiteboard'))
const note = () => whiteboard().getByText('Hier klemmt es')
// ohne Namen: Die Striche sind für Vorleser ausgeblendet.
const strokes = () => findAll('.strokes path', whiteboard())

/** Klickt mit der Maus an die Stelle des Terminals, was auch immer darüber liegt. */
async function clickTerminal() {
  await pointer.moveTo(sessionPane())
  await pointer.down()
  await pointer.up()
  await expect(terminalInput()).toBeFocused()
}

nordlicht(({ openProject }) => {
  test.describe('Mit einer Session arbeiten › Beim Vorführen auf der App zeichnen', () => {
    const { runInBackground, attachStarted } = useStartState()

    test('Mit dem Laserpointer bleibt die Session bedienbar; gezeichnet wird je Seite', async () => {
      const attachId = 'zeichnen03'

      await test.step('Umgebung Nordlicht öffnen, Kachel öffnen', async () => {
        await runInBackground(attachId)
        await openProject()
        await attachStarted(attachId)
        await openTile(sessionTitle).click()
        await expect.poll(() => terminalText()).toContain('Farbe')
        await expect(startSteps()).toHaveCount(0)
      })

      await test.step('„Auf der App zeichnen“', async () => {
        await toggle().click()
        await expect(tool('Laserpointer')).toHaveAttribute('aria-pressed', 'true')
      })

      await test.step('Ins Terminal klicken, „ja“ tippen', async () => {
        await clickTerminal()
        await keys('ja')
        await expect.poll(() => received(attachId)).toBe('ja')
      })

      await test.step('„Stift“, einen Strich ziehen', async () => {
        await tool('Stift').click()
        await pointer.moveTo(whiteboard(), { x: -120, y: -60 })
        await pointer.down()
        await pointer.moveBy(160, 40, { duration: 80 })
        await pointer.up()
        await expect(strokes()).toHaveCount(1)
      })

      await test.step('„xyz“ tippen', async () => {
        // Die App darunter ist gesperrt; die Mitschrift am Ende zeigt, dass nichts davon ankam.
        await keys('xyz')
        await expect(terminalInput()).not.toBeFocused()
      })

      await test.step('Doppelklick, „Hier klemmt es“, Esc', async () => {
        await whiteboard().dblclick({ position: { x: 300, y: 80 } })
        await keys('Hier klemmt es', Key.Escape)
        await expect(note()).toBeVisible()
      })

      await test.step('„Laserpointer“, zurück ins Raster', async () => {
        await tool('Laserpointer').click()
        await backToGrid()
        await expect(openTile(sessionTitle)).toBeVisible()
        await expect(strokes()).toHaveCount(0)
        await expect(note()).toHaveCount(0)
      })

      await test.step('Durch das Whiteboard die Kachel öffnen', async () => {
        await openTile(sessionTitle).click()
        await expect(strokes()).toHaveCount(1)
        await expect(note()).toBeVisible()
      })

      await test.step('„Stift“, Esc', async () => {
        await tool('Stift').click()
        await keys(Key.Escape)
        await expect(whiteboard()).toHaveCount(0)
        await expect(toggle()).toHaveAttribute('aria-pressed', 'false')
      })

      await test.step('Ins Terminal klicken, „ ok“ tippen', async () => {
        await clickTerminal()
        await keys(' ok')
        await expect.poll(() => received(attachId)).toBe('ja ok')
      })
    })
  })
})
