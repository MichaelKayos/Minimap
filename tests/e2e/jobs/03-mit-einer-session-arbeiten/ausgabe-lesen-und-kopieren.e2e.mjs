// Job 03 „Mit einer Session arbeiten“, Use Case 4 (job.md). Die lange Ausgabe kommt am Eingang des
// Renderers an, wie von der PTY, damit die Folge auf jeder Plattform dieselbe ist (terminal/69).
import { expect, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { expectFirstFrame } from '../../support/shared.mjs'
import { copyTerminalSelection } from '../../support/system.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { anchorState, selectWrappedLine, settledTerminal, writeTerminal } from '../../support/terminal-text.mjs'
import { useStartState, openTile, terminalInput, terminalText } from './ausgangslage.mjs'

const title = 'Unicode-Auswahl'
const terminalHost = '.fullscreen:not(.hidden) .terminal-frame .host'
const longLine = 'Auswahl 漢字 é 🧭 ' + 'z'.repeat(290) + ' Ende'
const anchor = 'Anker 1120'
const narrow = 1030
const wide = 1280
const height = 800

/** Schreibt Ausgabe in das Terminal im Vollbild, Stück für Stück. */
const writeOutput = (...chunks) => writeTerminal(terminalHost, chunks)

/** Wo der Anker relativ zum sichtbaren Ausschnitt steht; mit `seek` scrollt es vorher zu ihm. */
const scrollState = (seek = false) => anchorState(terminalHost, anchor, seek)

/** Wählt die lange Zeile im sichtbaren Ausschnitt aus, über alle ihre umgebrochenen Zeilen. */
const selectLongLine = () => selectWrappedLine(terminalHost, 'Auswahl ')

nordlicht(({ openProject }) => {
  test.describe('Mit einer Session arbeiten › Ausgabe lesen und kopieren', () => {
    const { runInBackground } = useStartState({ clipboard: true })

    test('Lange Ausgabe bleibt beim Lesen stehen, die umgebrochene Zeile kommt ganz in die Zwischenablage', async () => {
      let before

      await test.step('Umgebung Nordlicht öffnen, Kachel der Session öffnen', async () => {
        await runInBackground({ attachId: 'unicode03', sessionId: '00000000-0000-4000-8000-000000000069', name: title })
        await openProject()
        await host.viewport.set(narrow, height)
        await openTile(title).click()
        // Das Bild von attach steht, erst dann kommt die Ausgabe dazu.
        await expect.poll(() => terminalText()).toContain('Bereit.')
        await settledTerminal(terminalHost)
      })

      await test.step('Lange Ausgabe kommt an, zur Stelle „Anker 1120“ scrollen', async () => {
        const initial = Array.from({ length: 1119 }, (_, i) => `Anker ${i + 1}\r\n`).join('')
        const tail = Array.from({ length: 80 }, (_, i) => `Danach ${i + 1}\r\n`).join('')
        // Eine UTF-16-Grenze liegt mitten im Emoji; beide Stücke kommen geordnet bei xterm.js an.
        const split = longLine.indexOf('🧭') + 1
        await writeOutput(
          `\r\n${initial}${anchor}\r\n${longLine.slice(0, split)}`,
          `${longLine.slice(split)}\r\n${tail}`
        )
        before = await scrollState(true)
        expect(before).toMatchObject({ top: anchor, scrolledBack: true })
      })

      await test.step('Weitere Ausgabe zieht den Leser nicht ans Ende', async () => {
        await writeOutput('Spätere Ausgabe\r\n')
        expect(await scrollState()).toMatchObject({ top: anchor })
      })

      await test.step('Fenster breiter und wieder schmal', async () => {
        await host.viewport.set(wide, height)
        await expect.poll(async () => (await scrollState())?.cols).toBeGreaterThan(before.cols)
        await host.viewport.set(narrow, height)
        await expect.poll(async () => (await scrollState())?.cols).toBe(before.cols)
        // Beim erneuten Umbrechen kann xterm.js den Ausschnitt um eine Zeile versetzen.
        expect(Math.abs((await scrollState())?.anchorOffset ?? Infinity)).toBeLessThanOrEqual(2)
      })

      await test.step('Die umgebrochene Zeile auswählen', async () => {
        await scrollState(true)
        const selected = await selectLongLine()
        expect(selected).toEqual({ rows: expect.any(Number), selection: longLine })
        expect(selected?.rows).toBeGreaterThan(1)
      })

      await test.step('Kopieren', async () => {
        await expect(terminalInput()).toBeFocused()
        await expectFirstFrame()
        await host.clipboard.clear()
        await copyTerminalSelection()
        await expect.poll(async () => (await host.clipboard.read()).trimEnd()).toBe(longLine)
      })
    })
  })
})
