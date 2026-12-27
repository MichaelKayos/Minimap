// Job 11 „Eine Shell nutzen“, Use Case 5 (job.md), übernommen von testing/45 (69-terminals-ausgabe-links).
// Die Ausgabe kommt am Eingang des Renderers an, wie von der PTY, damit die Folge auf jeder Plattform dieselbe
// ist (terminal/69). Den Browser ersetzt `host.mockShell('openUrl')`.
import { exists, expect, find, pointer, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { preview, sidebarTab } from '../../support/shared.mjs'
import { copyTerminalSelection } from '../../support/system.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { allowMainError } from '../../support/logged-errors.mjs'
import {
  anchorState,
  selectWrappedLine,
  settledTerminal,
  textCenter,
  writeTerminal
} from '../../support/terminal-text.mjs'
import { useStartState, bufferText, newTerminal, shellInput, shellPane } from './ausgangslage.mjs'

const terminalHost = '.shell-pane .stage .host'
const longLine = 'Auswahl 漢字 é 🧭 ' + 'z'.repeat(290) + ' Ende'
const anchor = 'Anker 1120'
const narrow = 1030
const wide = 1280
const height = 800

/** Umgebung Nordlicht öffnen und eine Shell starten; sie meldet sich mit der Tastatur darin. */
async function openShell(openProject) {
  await openProject()
  // Im Bereich Sessions hieße auch das Plus der Gruppe „Terminals“ so.
  await sidebarTab('explorer').click()
  await newTerminal().click()
  await expect.poll(bufferText).toContain('fake$')
}

/** Schreibt Ausgabe in das Terminal der Shell im Feld, Stück für Stück. */
const writeOutput = (...chunks) => writeTerminal(terminalHost, chunks)

/** Wo der Anker relativ zum sichtbaren Ausschnitt steht; mit `seek` scrollt es vorher zu ihm. */
const scrollState = (seek = false) => anchorState(terminalHost, anchor, seek)

/** Wählt die lange Zeile im sichtbaren Ausschnitt aus, über alle ihre umgebrochenen Zeilen. */
const selectLongLine = () => selectWrappedLine(terminalHost, 'Auswahl ')

/** Die Mitte eines Textes im Terminal der Shell, in Koordinaten des Fensters. */
const centerOf = (text) => textCenter(terminalHost, text)

// ohne Namen: Den Handzeiger über einem Link setzt xterm als Klasse, ohne zugänglichen Namen.
const handPointer = () => find('.xterm-cursor-pointer', shellPane())

/** Fährt über `text`, erst daneben, dann darauf (xterm meldet das nur beim Wechsel der Zelle). */
async function hover(text) {
  const point = await centerOf(text)
  if (!point) throw new Error(`„${text}“ steht nicht im sichtbaren Puffer.`)
  await pointer.move(point.x + 300, point.y)
  await pointer.move(point.x, point.y, { duration: 50 })
  return point
}

/** Drücken und Loslassen auf derselben Stelle, wie xterm es für einen Link will. */
async function clickAt(point) {
  await pointer.move(point.x, point.y)
  await pointer.down()
  await pointer.up()
}

nordlicht(({ openProject }) => {
  test.describe('Eine Shell nutzen › Ausgabe der Shell nutzen', () => {
    useStartState({ clipboard: true })
    let external
    test.beforeEach(async () => {
      external = await host.mockShell('openUrl')
      await external.resolveWith(undefined)
    })
    test.afterEach(() => external.restore())

    test('Lange Ausgabe bleibt in der Shell beim Lesen stehen, die umgebrochene Zeile kommt ganz in die Zwischenablage', async () => {
      // Unter Windows (3 von 5 im Flake-Lauf 50009872152) verschluckt der ConPTY-Helfer eine Größenänderung (terminal/81).
      allowMainError({
        operation: 'ConPTY-Helfer: verschluckte Fehler',
        message: 'resize',
        reason: 'ConPTY unter Windows'
      })
      let before

      await test.step('Umgebung Nordlicht öffnen, „Neues Terminal“', async () => {
        await openShell(openProject)
        await host.viewport.set(narrow, height)
        await expect(shellInput()).toBeFocused()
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

      await test.step('Fenster breiter und wieder schmal: die Stelle bleibt in der Nähe', async () => {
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
        expect({ wrapped: (selected?.rows ?? 0) > 1, selection: selected?.selection }).toEqual({
          wrapped: true,
          selection: longLine
        })
      })

      await test.step('Kopieren', async () => {
        await expect(shellInput()).toBeFocused()
        await host.clipboard.clear()
        await copyTerminalSelection()
        await expect.poll(async () => (await host.clipboard.read()).trimEnd()).toBe(longLine)
      })
    })

    test('Ein Web-Link öffnet im Browser, ein Dateipfad bleibt Text', async () => {
      const url = 'https://example.invalid/shell'
      const path = 'src/navigation.ts'

      await test.step('Umgebung Nordlicht öffnen, „Neues Terminal“', async () => {
        await openShell(openProject)
        await expect(shellInput()).toBeFocused()
      })

      await test.step('Ausgabe mit einer Adresse und einem Pfad kommt an', async () => {
        await writeOutput(`\r\n${url}\r\n${path}\r\n`)
        await expect.poll(() => centerOf(path)).toBeDefined()
      })

      await test.step('Über die Adresse fahren: Handzeiger', async () => {
        await expect
          .poll(async () => {
            await hover(url)
            return exists(handPointer())
          })
          .toBe(true)
      })

      await test.step('Klicken: der Browser bekommt die Adresse', async () => {
        await clickAt(await centerOf(url))
        await expect.poll(() => external.calls()).toEqual([[url]])
      })

      await test.step('Über den Pfad fahren und klicken: kein Handzeiger', async () => {
        await clickAt(await hover(path))
        await expect(handPointer()).toHaveCount(0)
      })

      await test.step('Noch einmal die Adresse klicken: der Browser bekommt sie wieder', async () => {
        await clickAt(await hover(url))
        await expect.poll(() => external.calls()).toEqual([[url], [url]])
      })

      await test.step('Der Pfad öffnete keine Datei', async () => {
        await expect(preview()).toHaveCount(0)
      })
    })
  })
})
