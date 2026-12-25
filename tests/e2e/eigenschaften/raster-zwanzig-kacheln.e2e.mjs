// Eigenschaft: Mit zwanzig Kacheln, darunter Shells, zeigt jede ihr Terminal in derselben Größe wie im Feld (eine
// Session hat unter dem Terminal ihre Fußzeile, eine Shell nicht: sessions/65), und
// das Raster bleibt in 1920 × 1080 und 1244 × 800 lesbar, ohne dass der
// Hauptprozess hängt. Übernommen aus dem alten Fall 05c-raster-zwanzig-kacheln (terminal/42, testing/54).
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { e2eRoot, expect, find, findAll, inPage, pause, screenshot, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { backToGrid, backgroundSessions } from '../support/shared.mjs'
import { nordlicht } from '../support/nordlicht.mjs'

const agentsFile = join(e2eRoot, 'agents.json')

/** Schreibt die Vorlage samt `sessions`; der Rahmen nordlicht() schreibt agents.json danach zurück. */
let seeded
async function run(sessions) {
  seeded ??= JSON.parse(await readFile(agentsFile, 'utf8'))
  await writeFile(agentsFile, JSON.stringify([...seeded, ...sessions]))
}

/** Je Kachel: Art, Spalten, Zeilen, Breite einer Zelle und ob das Bild da ist. */
const tiles = () =>
  inPage(() =>
    [...document.querySelectorAll('article.has-live .host')].map((host) => {
      const terminal = host.minimapTerminal
      const cell = terminal?._core?._renderService?.dimensions?.css?.cell
      return {
        kind: host.closest('article')?.classList.contains('shell') ? 'shell' : 'session',
        cols: terminal?.cols,
        rows: terminal?.rows,
        cell: cell && Math.round(cell.width * 1000) / 1000,
        shown: !host.classList.contains('waiting')
      }
    })
  )

/** Spalten, sichtbare Kacheln und die schmalste Kachel mit dem, was ihr Terminal zeigt, bei dieser Ansicht. */
async function measure(width, height) {
  await host.viewport.set(width, height)
  try {
    // Dass das Raster die neue Größe fertig gelegt hat, zeigt kein Zustand.
    await pause(400)
    return await inPage(() => {
      const raster = document.querySelector('.overview .raster')
      const all = [...raster.querySelectorAll('article')]
      const live = all.filter((tile) => tile.querySelector('.live .host'))
      const scaled = (tile, side) => {
        const host = tile.querySelector('.live .host')
        const cell = host.minimapTerminal._core._renderService.dimensions.css.cell[side]
        return cell * (host.getBoundingClientRect().width / host.offsetWidth)
      }
      return {
        columns: getComputedStyle(raster).gridTemplateColumns.split(' ').length,
        tiles: all.length,
        narrowest: Math.round(Math.min(...all.map((tile) => tile.getBoundingClientRect().width))),
        // So viele Spalten des Terminals zeigt die schmalste Kachel mit Terminal.
        shownColumns: Math.min(
          ...live.map((tile) =>
            Math.floor(
              (tile.querySelector('.live').clientWidth - tile.querySelector('.live .host').offsetLeft) /
                scaled(tile, 'width')
            )
          )
        ),
        // So viele Zeilen zeigt die Vorschau: Höhe des Ausschnitts durch die Höhe einer Zeile.
        shownRows: Math.min(
          ...live.map(
            (tile) => Math.round(((tile.querySelector('.live').clientHeight - 4) / scaled(tile, 'height')) * 10) / 10
          )
        )
      }
    })
  } finally {
    await host.viewport.clear()
  }
}

/** Bild für die Doku nach `MINIMAP_E2E_ASSETS`, nur wenn gesetzt (kein README-Bild). */
async function shoot(name) {
  const directory = process.env.MINIMAP_E2E_ASSETS
  if (!directory) return
  await mkdir(directory, { recursive: true })
  await host.viewport.set(1920, 1080)
  try {
    // Dass das Raster die neue Größe fertig gelegt hat, zeigt kein Zustand.
    await pause(400)
    await screenshot(join(directory, `${name}.png`))
  } finally {
    await host.viewport.clear()
  }
}

nordlicht(({ openProject }) => {
  test.describe('Eigenschaft › Zwanzig Kacheln', () => {
    test.beforeEach(() => {
      seeded = undefined
    })

    test('Zwanzig Kacheln, darunter vier Shells, zeigen jede ihr Terminal in der Größe ihres Feldes', async () => {
      await test.step('Sechzehn Sessions, Umgebung Nordlicht öffnen', async () => {
        await run(backgroundSessions(16, '02', 'zwanzig'))
        await openProject()
        await expect.poll(async () => (await tiles()).length).toBe(16)
      })

      await test.step('Vier Shells dazu: zwanzig Kacheln, vier davon Shells', async () => {
        // Jede neue Shell ersetzt die vorige im losen Tab (app-rahmen/92); die vorige läuft weiter, ihre Kachel steht
        // im Raster. Gezählt werden darum die Shells im Hauptprozess, im Bild steht je eine mit ihrem Terminal.
        const keptShells = async () => (await inPage(() => window.minimap.shell.kept())).length
        for (let shell = 0; shell < 4; shell += 1) {
          await backToGrid()
          // ohne Namen: Der Knopf „Neues Terminal“ steht neben „Neue Session“ und heißt wie der Eintrag im Menü.
          await find('.new-actions button.new-terminal').click()
          await expect.poll(keptShells).toBe(shell + 1)
          // ohne Namen: Das Terminal einer Shell hängt an Elementen ohne Namen.
          await expect(findAll('.shell-pane .stage .xterm').filter({ visible: true })).toHaveCount(1)
        }
        await backToGrid()
        await expect.poll(async () => (await tiles()).length).toBe(20)
        await expect(findAll('.raster > article.shell')).toHaveCount(4)
      })

      const measured = await test.step('Jede Kachel zeigt ihr Terminal', async () => {
        await waitUntil(async () => (await tiles()).every((tile) => tile.shown), {
          timeout: 60_000,
          timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.'
        })
        // Verlorene Kontexte melden sich erst nach einem Bild.
        await pause(1_000)
        const now = await tiles()
        console.log('ZWANZIG', JSON.stringify(now))
        expect(now.every((tile) => tile.shown)).toBe(true)
        return now
      })

      await test.step('Alle Terminals haben dieselben Spalten und Zellen, je Art dieselben Zeilen', async () => {
        expect(new Set(measured.map(({ cols }) => cols)).size).toBe(1)
        expect(new Set(measured.map(({ cell }) => cell)).size).toBe(1)
        const rowsOf = (kind) => new Set(measured.filter((tile) => tile.kind === kind).map(({ rows }) => rows))
        expect(rowsOf('session').size).toBe(1)
        expect(rowsOf('shell').size).toBe(1)
        // Die Shell hat keine Fußzeile: Ihr Terminal hat mindestens so viele Zeilen wie das einer Session.
        expect([...rowsOf('shell')][0]).toBeGreaterThanOrEqual([...rowsOf('session')][0])
      })
    })

    test('Zwanzig Sessions: der Hauptprozess hängt nicht, und 1244 × 800 zeigt zwei Spalten mit 80 Zeichen', async () => {
      await test.step('Drei Sessions, Umgebung Nordlicht öffnen', async () => {
        await run(backgroundSessions(3, '03', 'raster'))
        await openProject()
        await waitUntil(async () => (await findAll('article.has-live .host:not(.waiting)').count()) === 3, {
          timeout: 30_000,
          timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.'
        })
        await expect(findAll('article.has-live')).toHaveCount(3)
        await shoot('raster-fuenf')
      })

      const delay =
        await test.step('Siebzehn Sessions kommen dazu: zwanzig zeigen ihr Terminal, der Hauptprozess wartet nie 500 ms', async () => {
          await host.measure.eventLoopDelay.start()
          await run(backgroundSessions(20, '03', 'raster'))
          await expect(findAll('article.has-live')).toHaveCount(20, { timeout: 30_000 })
          await waitUntil(async () => (await findAll('article.has-live .host:not(.waiting)').count()) === 20, {
            timeout: 90_000,
            timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.'
          })
          const measured = await host.measure.eventLoopDelay.stop()
          expect(measured.mainMaxDelayMs).toBeLessThan(500)
          return measured
        })

      const large = await test.step('1920 × 1080: mehr als zwei Spalten', async () => {
        const result = await measure(1920, 1080)
        expect(result.columns).toBeGreaterThan(2)
        return result
      })

      await test.step('1244 × 800: zwei Spalten, jede Kachel zeigt 80 Zeichen', async () => {
        // Das Ribbon (app-rahmen/65) ist 44 px breit; bei 1200 × 800 fehlen dem Raster damit 44 px für die zweite
        // Spalte (80 Spalten des Terminals je Kachel, sessions/33). 1244 × 800 gibt ihm die Breite von früher 1200 × 800.
        const small = await measure(1244, 800)
        console.log('MESSUNG12', JSON.stringify({ large, small, main: delay }))
        expect(small.columns).toBe(2)
        expect(small.shownColumns).toBeGreaterThanOrEqual(80)
        await shoot('raster-zwanzig')
      })
    })

    // Welchen Zeichner ein System nimmt (ADR 0003), prüft terminal-look.test.ts; hier gilt nur, dass alle
    // zwanzig PTYs dieselbe Größe melden und kein WebGL-Kontext verloren geht (testing/64).
    test('Zwanzig PTYs behalten nach einer Größenänderung dieselbe Spaltenzahl', async () => {
      const projectWindow = { containing: 'Nordlicht' }
      const count = 20
      const report = () =>
        inPage(() => ({
          contextLost: document.documentElement.hasAttribute('data-context-lost'),
          screens: [...document.querySelectorAll('article.has-live .host:not(.waiting)')].map((host) => {
            const terminal = host.minimapTerminal
            return {
              cols: terminal?.cols,
              size: `${terminal?.cols}x${terminal?.rows}`,
              ptyLine: terminal?.buffer.active.getLine(1)?.translateToString(true)
            }
          })
        }))
      /** Wartet, bis jede PTY ihre Größe im Bild meldet, und gibt die Spaltenzahl. */
      async function ptySize(previousCols) {
        const { contextLost, screens } = await waitUntil(
          async () => {
            const now = await report()
            const ready =
              now.screens.length === count &&
              now.screens.every((tile) => tile.cols !== previousCols && tile.ptyLine === `Größe ${tile.size}`)
            return (now.contextLost || ready) && now
          },
          { timeout: 20_000, timeoutMsg: 'Nicht jede PTY zeichnet mit der aktuellen Größe ihrer Kachel.' }
        )
        expect(contextLost, 'Eine Kachel hat ihren WebGL-Kontext verloren.').toBe(false)
        expect([...new Set(screens.map((tile) => tile.ptyLine))]).toEqual([screens[0].ptyLine])
        return screens[0].cols
      }

      const [width, height] = await test.step('Umgebung Nordlicht öffnen', async () => {
        await openProject()
        const size = await host.window.size(projectWindow)
        if (!size) throw new Error('Das Fenster Nordlicht hat keine Größe.')
        expect(size[0]).toBeGreaterThan(0)
        // Beim alten Zeichner beendet der Kontextverlust das Warten sofort.
        await inPage(() => {
          document.addEventListener(
            'webglcontextlost',
            () => document.documentElement.setAttribute('data-context-lost', ''),
            { capture: true, once: true }
          )
        })
        return size
      })
      try {
        const first = await test.step('Zwanzig Sessions: jede PTY meldet dieselbe Größe', () =>
          run(backgroundSessions(count, '03', 'echt-raster')).then(() => ptySize()))
        await test.step('240 px breiter: jede PTY meldet die neue Größe', async () => {
          await host.window.resize(projectWindow, width + 240, height)
          expect(await ptySize(first)).not.toBe(first)
        })
      } finally {
        await host.window.resize(projectWindow, width, height)
      }
    })
  })
})
