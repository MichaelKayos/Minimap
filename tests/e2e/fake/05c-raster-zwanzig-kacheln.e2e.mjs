import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionTitles } from '../fixtures/fixtures.mjs'
import {
  Key,
  expect,
  find,
  findAll,
  inPage,
  innerText,
  keys,
  pause,
  screenshot,
  test,
  waitUntil,
  e2eRoot
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { project, backToGrid, isWindows, isMac, withDialogs } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test('behält bei zwanzig Kacheln, darunter Shells, in jeder Kachel Bild und Spaltenzahl', async () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = Array.from({ length: 16 }, (_, index) => ({
      sessionId: `00000000-0000-4000-8000-0000000002${String(index).padStart(2, '0')}`,
      id: `zwanzig${index}`,
      kind: 'background',
      status: 'idle',
      cwd: project,
      startedAt: Date.now()
    }))
    /** Je Kachel: Spalten, Zeilen, Breite einer Zelle und ob WebGL zeichnet. */
    const tiles = () =>
      inPage(() =>
        [...document.querySelectorAll('article.has-live .host')].map((host) => {
          const terminal = host.minimapTerminal
          const cell = terminal?._core?._renderService?.dimensions?.css?.cell
          return {
            cols: terminal?.cols,
            rows: terminal?.rows,
            cell: cell && Math.round(cell.width * 1000) / 1000,
            webgl: !!host.querySelector('canvas'),
            shown: !host.classList.contains('waiting')
          }
        })
      )
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...running]))
      await openProject()
      await waitUntil(async () => (await tiles()).length === 16)
      for (let shell = 0; shell < 4; shell += 1) {
        await backToGrid()
        await find('.new-actions button.new-terminal').click()
        await expect(findAll('.shell-pane .stage .xterm')).toHaveCount(shell + 1)
      }
      await backToGrid()
      await waitUntil(async () => (await tiles()).length === 20)
      await expect(findAll('.raster > article.shell')).toHaveCount(4)
      await waitUntil(async () => (await tiles()).every((tile) => tile.shown), {
        timeout: 60_000,
        timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.'
      })
      // Verlorene Kontexte melden sich erst nach einem Bild.
      await pause(1_000)
      const measured = await tiles()
      console.log('ZWANZIG', JSON.stringify(measured))
      expect(new Set(measured.map(({ cols, rows }) => `${cols}x${rows}`)).size).toBe(1)
      expect(new Set(measured.map(({ cell }) => cell)).size).toBe(1)
      // Unter macOS zeichnet jede Kachel mit WebGL, auch die der Shells: Kein Kontext ging verloren (ADR 0003).
      if (isMac) expect(measured.every((tile) => tile.webgl)).toBe(true)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('misst das Raster mit zwanzig Sessions bei 1920 × 1080 und 1200 × 800', async () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const many = (count) =>
      Array.from({ length: count }, (_, index) => ({
        sessionId: `00000000-0000-4000-8000-0000000003${String(index).padStart(2, '0')}`,
        id: `raster${index}`,
        kind: 'background',
        status: 'idle',
        cwd: project,
        startedAt: Date.now()
      }))
    /** Spalten, sichtbare Kacheln und die schmalste Kachel bei dieser Fenstergröße. */
    const measure = async (width, height) => {
      await host.viewport.set(width, height)
      try {
        await pause(400)
        return await inPage(() => {
          const raster = document.querySelector('.overview .raster')
          const tiles = [...raster.querySelectorAll('article')]
          const inView = tiles.filter((tile) => {
            const box = tile.getBoundingClientRect()
            return box.top >= 0 && box.bottom <= innerHeight && box.width > 0
          })
          return {
            columns: getComputedStyle(raster).gridTemplateColumns.split(' ').length,
            tiles: tiles.length,
            visible: inView.length,
            narrowest: Math.round(Math.min(...tiles.map((tile) => tile.getBoundingClientRect().width))),
            // So viele Spalten des Terminals zeigt die schmalste Kachel mit Terminal.
            shownColumns: Math.min(
              ...tiles
                .filter((tile) => tile.querySelector('.live .host'))
                .map((tile) => {
                  const host = tile.querySelector('.live .host')
                  const cell = host.minimapTerminal._core._renderService.dimensions.css.cell.width
                  const scale = host.getBoundingClientRect().width / host.offsetWidth
                  return Math.floor((tile.querySelector('.live').clientWidth - host.offsetLeft) / (cell * scale))
                })
            ),
            // So viele Zeilen zeigt die Vorschau: Höhe des Ausschnitts durch die Höhe einer Zeile.
            shownRows: Math.min(
              ...tiles
                .filter((tile) => tile.querySelector('.live .host'))
                .map((tile) => {
                  const host = tile.querySelector('.live .host')
                  const cell = host.minimapTerminal._core._renderService.dimensions.css.cell.height
                  const scale = host.getBoundingClientRect().width / host.offsetWidth
                  return Math.round(((tile.querySelector('.live').clientHeight - 4) / (cell * scale)) * 10) / 10
                })
            ),
            liveHeight: Math.min(...tiles.map((tile) => tile.querySelector('.live')?.clientHeight ?? Infinity)),
            cellHeight:
              document.querySelector('.live .host').minimapTerminal._core._renderService.dimensions.css.cell.height
          }
        })
      } finally {
        await host.viewport.clear()
      }
    }
    const shoot = async (name) => {
      const directory = process.env.MINIMAP_E2E_ASSETS
      if (!directory) return
      await mkdir(directory, { recursive: true })
      await host.viewport.set(1920, 1080)
      try {
        await pause(400)
        await screenshot(join(directory, `${name}.png`))
      } finally {
        await host.viewport.clear()
      }
    }
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...many(3)]))
      await openProject()
      await waitUntil(async () => (await findAll('article.has-live .host:not(.waiting)').count()) === 3, {
        timeout: 30_000,
        timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.'
      })
      await shoot('raster-fuenf')
      await host.measure.eventLoopDelay.start()
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...many(20)]))
      await waitUntil(async () => (await findAll('article.has-live').count()) === 20, { timeout: 30_000 })
      await waitUntil(async () => (await findAll('article.has-live .host:not(.waiting)').count()) === 20, {
        timeout: 90_000,
        timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.'
      })
      // `main` heißt hier im Original eine Messung; umbenannt, weil `main` früher der Hauptprozess-Helfer war.
      const mainDelay = await host.measure.eventLoopDelay.stop()
      const large = await measure(1920, 1080)
      const small = await measure(1200, 800)
      console.log('MESSUNG12', JSON.stringify({ large, small, main: mainDelay }))
      await shoot('raster-zwanzig')
      expect(mainDelay.mainMaxDelayMs).toBeLessThan(500)
      expect(small.columns).toBe(2)
      expect(small.shownColumns).toBeGreaterThanOrEqual(80)
      expect(large.columns).toBeGreaterThan(2)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('filtert das Raster über die Zähler, mit der Tastatur, ohne Terminals zu verlieren', async () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const live = {
      sessionId: '00000000-0000-4000-8000-000000000003',
      id: 'filter12',
      kind: 'background',
      status: 'idle',
      cwd: project,
      startedAt: Date.now()
    }
    const shown = () =>
      inPage(() =>
        [...document.querySelectorAll('.overview .raster article')]
          .filter((tile) => getComputedStyle(tile).display !== 'none')
          .map((tile) => tile.querySelector('h2')?.textContent.trim())
      )
    const filter = (word) => find(`//ul[@aria-label="Sessions je Status"]//button[contains(., "${word}")]`)
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), live]))
      await openProject()
      await expect(find('article.has-live .host:not(.waiting) .xterm-screen')).toBeAttached()
      await inPage(() => {
        document.querySelector('article.has-live .xterm-screen').minimapSeen = true
      })
      // Erst wenn jede Kachel ihren Status hat; ohne Status bleibt eine Kachel immer sichtbar.
      await expect(filter('frei')).toContainText('1 frei', innerText)
      const all = await shown()
      expect(all).toHaveLength(3)

      // Mit der Tastatur: Fokus auf den Zähler, Eingabe filtert, Leertaste hebt auf.
      await inPage(() => document.querySelector('.count-filter')?.focus())
      await expect(filter('braucht dich')).toBeFocused()
      await keys(Key.Enter)
      await expect(filter('braucht dich')).toHaveAttribute('aria-pressed', 'true')
      expect(await shown()).toEqual([sessionTitles.review])
      await expect(find('.new-session')).toBeVisible()
      await keys(Key.Space)
      await expect(filter('braucht dich')).toHaveAttribute('aria-pressed', 'false')
      expect(await shown()).toEqual(all)
      // „Alle zeigen“ erscheint nur mit Filter; Esc im Raster hebt ihn auf (app-rahmen/21, F14).
      await expect(find('.counts .show-all')).not.toBeAttached()
      await keys(Key.Enter)
      await expect(find('.counts .show-all')).toBeVisible()
      await keys(Key.Escape)
      await expect(filter('braucht dich')).toHaveAttribute('aria-pressed', 'false')
      await expect(filter('braucht dich')).toBeFocused()
      expect(await shown()).toEqual(all)
      await keys(Key.Enter)
      await find('.counts .show-all button').click()
      await expect(filter('braucht dich')).toHaveAttribute('aria-pressed', 'false')
      expect(await shown()).toEqual(all)
      // Das Terminal der ausgeblendeten Kachel blieb dasselbe.
      expect(await inPage(() => !!document.querySelector('article.has-live .xterm-screen')?.minimapSeen)).toBe(true)

      // Sortieren nach Status: Die Kacheln behalten ihre Größe (U6).
      const sizes = () =>
        inPage(() =>
          [...document.querySelectorAll('.overview .raster > article')]
            .map((tile) => `${Math.round(tile.offsetWidth)}x${Math.round(tile.offsetHeight)}`)
            .sort()
        )
      const before = await sizes()
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), { ...live, status: 'busy' }]))
      await waitUntil(async () => (await shown()).indexOf(sessionTitles.finished) === 1, {
        timeoutMsg: 'Die Kachel ist nicht nach vorn gerückt.'
      })
      expect(await sizes()).toEqual(before)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('beendet eine Session über das Quadrat auf der Kachel', async () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = {
      sessionId: '00000000-0000-4000-8000-000000000003',
      id: 'kachel-stop',
      kind: 'background',
      status: 'idle',
      cwd: project,
      startedAt: Date.now()
    }
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await withDialogs(async ({ message }) => {
        await openProject()
        const stopOnTile = find('article.has-live button[aria-label="Session beenden"]')
        await expect(stopOnTile).toBeVisible()
        // Unter Windows fragt die App nur, wenn die Kachel ihr Terminal schon
        // angehängt hat. Vorher wartet sie womöglich noch auf ihre Reihe.
        if (isWindows) {
          await waitUntil(
            () =>
              inPage(
                () => !!document.querySelector('article.has-live')?.querySelector('.host:not(.waiting) .xterm-screen')
              ),
            { timeout: 30_000, timeoutMsg: 'Die Kachel zeigt ihr Terminal nicht.' }
          )
        }
        await stopOnTile.click()
        // Auf der Kachel öffnet der Klick nicht die Session.
        await expect(find('.terminal-frame')).not.toBeVisible()
        // Unter Windows hat die Kachel ein Terminal, darum fragt die App nach.
        if (isWindows) await find('button.confirm', find('dialog.stop-question')).click()
        await expect(find('.operation-stack')).toContainText('Session beendet', innerText)
        expect(await message.calls()).toEqual([])
      })
    } finally {
      await writeFile(agentsFile, agents)
    }
  })
})
