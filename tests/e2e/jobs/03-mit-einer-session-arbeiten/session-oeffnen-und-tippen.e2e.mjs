// Job 03 „Mit einer Session arbeiten“, Use Case 2 (job.md). Die Session hängt am nachgebauten
// `claude attach` (tests/e2e/fixtures/terminal-fixture.cjs): Es zeigt eine farbige Zeile, schreibt jede
// Eingabe in die Mitschrift und meldet mit `maus…` jede Mausbewegung wie Claude Code im Vollbild; `echt…`
// zeichnet wie das echte `attach` erst Platzhalter, dann jedes Bild in seiner Größe neu.
import { Key, expect, inPage, keys, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { backToGrid } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  useStartState,
  openTile,
  received,
  startSteps,
  sessionTitle,
  terminalInput,
  terminalSize,
  terminalText
} from './ausgangslage.mjs'

/** Farbe der Zelle „F“ der farbigen Zeile in der Kachel der Session. */
const colorInTile = (title) =>
  inPage((title) => {
    const tile = [...document.querySelectorAll('article')].find((article) =>
      article.querySelector(`[aria-label="Session öffnen: ${title}"]`)
    )
    // ohne Namen: Der Puffer von xterm hängt an einem Element ohne Namen.
    const buffer = tile?.querySelector('.host')?.minimapTerminal?.buffer.active
    for (let row = 0; buffer && row < buffer.length; row += 1) {
      const line = buffer.getLine(row)
      const column = line?.translateToString().indexOf('Farbe') ?? -1
      if (column >= 0) return { rgb: !!line.getCell(column).isFgRGB(), color: line.getCell(column).getFgColor() }
    }
    return null
  }, title)

nordlicht(({ openProject }) => {
  test.describe('Mit einer Session arbeiten › Session öffnen und tippen', () => {
    const { runInBackground, attachStarted } = useStartState()
    /** Die Größe des Fensters vor dem Verkleinern; `afterEach` stellt sie wieder her. */
    let windowSize
    test.afterEach(async () => {
      if (windowSize) await host.window.resize({ containing: 'Nordlicht' }, windowSize[0], windowSize[1])
      windowSize = undefined
    })

    test('Getipptes kommt in der Session an; ihr Terminal behält die Größe zwischen Kachel und Vollbild', async () => {
      const attachId = 'tippen03'
      let inTile

      await test.step('Umgebung Nordlicht öffnen', async () => {
        await runInBackground(attachId)
        await openProject()
        await attachStarted(attachId)
        await expect.poll(() => terminalSize(sessionTitle)).not.toBeNull()
        inTile = await terminalSize(sessionTitle)
      })

      await test.step('Die Kachel zeigt die farbige Zeile aus attach', async () => {
        await expect.poll(() => colorInTile(sessionTitle)).toEqual({ rgb: true, color: 0xd77757 })
      })

      await test.step('Kachel öffnen', async () => {
        await openTile(sessionTitle).click()
        await expect.poll(() => terminalSize()).toEqual(inTile)
        // Erst mit dem ersten Bild geht Getipptes als Tastatur durch, vorher kommt es als Eingefügtes an.
        await expect.poll(() => terminalText()).toContain('Farbe')
        await expect(startSteps()).toHaveCount(0)
      })

      await test.step('„weiter bitte“ tippen, Enter', async () => {
        await expect(terminalInput()).toBeFocused()
        await keys('weiter bitte', Key.Enter)
        await expect.poll(() => received(attachId)).toBe('weiter bitte\r')
      })

      await test.step('Zurück ins Raster', async () => {
        await backToGrid()
        await expect.poll(() => terminalSize(sessionTitle)).toEqual(inTile)
      })
    })

    test('Nach einer Größenänderung des Fensters zeichnet die Session in der neuen Größe', async () => {
      const title = 'Neu zeichnen'
      /** Das Bild von `echt…` nennt die Größe, für die es gezeichnet ist. */
      const drawnAtSize = async () => {
        const size = await terminalSize()
        return !!size && (await terminalText()).includes(`Größe ${size.cols}x${size.rows}`)
      }
      let first

      await test.step('Umgebung Nordlicht öffnen', async () => {
        await runInBackground({ attachId: 'echt03', sessionId: '00000000-0000-4000-8000-000000002121', name: title })
        await openProject()
        await expect.poll(() => terminalText(title), { timeout: 20_000 }).toContain('Größe ')
      })

      await test.step('Kachel öffnen', async () => {
        await openTile(title).click()
        await expect.poll(drawnAtSize, { timeout: 20_000 }).toBe(true)
        first = await terminalSize()
      })

      await test.step('Die Platzhalter von attach sind weg', async () => {
        await expect.poll(() => terminalText()).not.toMatch(/Starting background service|Attaching/)
      })

      await test.step('Fenster verkleinern', async () => {
        windowSize = await host.window.size({ containing: 'Nordlicht' })
        const [width, height] = windowSize ?? [0, 0]
        await host.window.resize({ containing: 'Nordlicht' }, width - 240, height - 120)
        await expect.poll(() => terminalSize()).not.toEqual(first)
      })

      await test.step('attach zeichnet in der neuen Größe', async () => {
        await expect.poll(drawnAtSize).toBe(true)
      })
    })
  })
})
