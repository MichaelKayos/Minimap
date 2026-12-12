import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName } from '../fixtures/fixtures.mjs'
import { Key, expect, find, findAll, inPage, keys, pause, test, waitUntil, e2eRoot } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { project, sidebarTab, isWindows, isMac } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test('hängt zehn Sessions an, bis jede Kachel ihr Terminal zeigt', async () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = Array.from({ length: 10 }, (_, index) => ({
      sessionId: `00000000-0000-4000-8000-0000000001${String(index).padStart(2, '0')}`,
      id: `zehn${index}`,
      kind: 'background',
      status: 'idle',
      cwd: project,
      startedAt: Date.now()
    }))
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...running]))
      await openProject()
      // Alle 100 ms: Jede Terminal-Fläche zeigt ihr Bild oder sagt, was geschieht (T1).
      await inPage(() => {
        window.minimapEmpty = []
        window.minimapSampler = setInterval(() => {
          for (const live of document.querySelectorAll('article .live')) {
            const shown = live.querySelector('.host:not(.waiting) .xterm-screen')
            const told = live.querySelector('.surface .step')?.textContent.trim()
            if (!shown && !told)
              window.minimapEmpty.push(live.closest('article').querySelector('h2')?.textContent.trim())
          }
        }, 100)
      })
      await waitUntil(async () => (await findAll('article.has-live').count()) === 10)
      // Unter Windows warten einige erst, am Ende zeigt jede ihr Terminal.
      await waitUntil(
        () =>
          inPage(() =>
            [...document.querySelectorAll('article.has-live')].every(
              (tile) => tile.querySelector('.host:not(.waiting) .xterm-screen') && !tile.querySelector('.surface')
            )
          ),
        { timeout: 30_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' }
      )
      const empty = await inPage(() => {
        clearInterval(window.minimapSampler)
        return window.minimapEmpty
      })
      expect(empty).toEqual([])
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  /**
   * Drei Sessions, deren `attach` kein Bild schickt, bis der Test es erlaubt
   * (`zoegert` in terminal-fixture.cjs). Unter Windows hängen zwei zugleich an
   * (`attachLimitFor`), die dritte wartet auf ihre Reihe.
   */
  async function withHeldAttaches(run) {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const held = Array.from({ length: 3 }, (_, index) => ({
      sessionId: `00000000-0000-4000-8000-0000000021${String(index).padStart(2, '0')}`,
      id: `zoegert${index}`,
      kind: 'background',
      status: 'idle',
      cwd: project,
      startedAt: Date.now() + index
    }))
    const release = join(e2eRoot, 'eingabe-')
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...held]))
      await openProject()
      // Genau diese drei: Ein neues Fenster zeigt bis zur nächsten Abfrage noch den Stand
      // von davor, etwa die zehn Sessions des Falls davor, die es nicht mehr gibt.
      await waitUntil(async () => (await findAll('article.has-live').count()) === held.length, {
        timeoutMsg: 'Die Kacheln zeigen nicht genau die wartenden Sessions.'
      })
      await run({ release: () => Promise.all(held.map(({ id }) => writeFile(`${release}${id}-los`, ''))) })
    } finally {
      await writeFile(agentsFile, agents)
      await Promise.all(held.map(({ id }) => rm(`${release}${id}-los`, { force: true })))
    }
  }

  test('bewegt mit „weniger Bewegung“ nichts: kein Pulsieren, kein Überblenden, kein drehender Kreis (Feinschliff 21)', async () => {
    /** Laufende CSS-Animationen und Übergänge mit Dauer, für die Fehlermeldung benannt. */
    const moving = () =>
      inPage(() => [
        ...document
          .getAnimations()
          .map(
            (animation) =>
              `${animation.animationName ?? animation.transitionProperty}@${animation.effect?.target?.className}`
          ),
        ...[...document.querySelectorAll('.host')]
          .filter((host) => getComputedStyle(host).transitionDuration !== '0s')
          .map(() => 'Überblenden .host')
      ])
    await withHeldAttaches(async ({ release }) => {
      // Ausdrücklich ohne die Einstellung: Wo Windows Animationen abschaltet (Server, Runner in CI),
      // meldet Chromium sie von sich aus als gesetzt.
      await host.media.emulate({ reducedMotion: 'no-preference' })
      // Dann pulsiert der Rahmen der Session, die auf dich wartet: Die Prüfung sieht Bewegung.
      await waitUntil(async () => (await moving()).length > 0, {
        timeoutMsg: 'Ohne „weniger Bewegung“ bewegt sich nichts; die Prüfung taugt nicht.'
      })
      await host.media.emulate({ reducedMotion: 'reduce' })
      try {
        await waitUntil(async () => (await moving()).length === 0, {
          timeoutMsg: 'Mit „weniger Bewegung“ bewegt sich noch etwas.'
        }).catch(async (error) => {
          throw new Error(`${error.message} ${JSON.stringify(await moving())}`)
        })
        // Im Vollbild einer Session, die gerade anhängt, läuft ein Schritt: sonst mit drehendem Kreis.
        await inPage(() =>
          [...document.querySelectorAll('article.has-live')]
            .find((tile) => !tile.innerText.includes('Wartet auf Verbindung'))
            ?.querySelector('button.open-session')
            ?.click()
        )
        await expect(find('.fullscreen:not(.hidden) .running')).toBeAttached()
        // Eine vorhandene Session zeigt dieselbe Schrittliste wie ein Start, mit den letzten beiden Schritten (Windows-Terminal 06).
        expect(await findAll('.fullscreen:not(.hidden) .start-steps .steps > li').count()).toBe(2)
        expect(await moving()).toEqual([])
        await release()
        await waitUntil(
          () =>
            inPage(() =>
              [...document.querySelectorAll('article.has-live')].every((tile) => !tile.querySelector('.surface'))
            ),
          { timeout: 20_000 }
        )
        expect(await moving()).toEqual([])
      } finally {
        await host.media.emulate({ reducedMotion: null })
      }
    })
  })

  test('lässt die Session-Suche der Seitenleiste im Fokus, wenn das Terminal dahinter fertig anhängt (Feinschliff 25)', async () => {
    await withHeldAttaches(async ({ release }) => {
      await inPage(() =>
        [...document.querySelectorAll('article.has-live')]
          .find((tile) => !tile.innerText.includes('Wartet auf Verbindung'))
          ?.querySelector('button.open-session')
          ?.click()
      )
      await expect(find('.fullscreen:not(.hidden) .start-steps')).toBeAttached()
      // Strg+F: die Session-Suche, auch aus dem Vollbild.
      const field = find('#sidebar-panel-sessions input[type="search"]')
      try {
        await keys(isMac ? Key.Meta : Key.Control, 'f')
        await expect(field).toBeFocused()
        await release()
        await waitUntil(
          () =>
            inPage(
              () =>
                !!document.querySelector('.fullscreen:not(.hidden) .host:not(.waiting) .xterm-screen') &&
                !document.querySelector('.fullscreen:not(.hidden) .start-steps')
            ),
          { timeout: 20_000, timeoutMsg: 'Das Terminal im Vollbild hängt nicht an.' }
        )
        // Ein Takt für das Aktivieren des Terminals nach dem ersten Bild.
        await pause(300)
        await expect(field).toBeFocused()
      } finally {
        await sidebarTab('explorer').click()
      }
    })
  })

  test('rechnet beim Ziehen am Fensterrand die Kacheln erst am Ende neu', async () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = Array.from({ length: 10 }, (_, index) => ({
      sessionId: `00000000-0000-4000-8000-0000000004${String(index).padStart(2, '0')}`,
      id: `ziehen${index}`,
      kind: 'background',
      status: 'idle',
      cwd: project,
      startedAt: Date.now()
    }))
    const fits = () =>
      inPage(() => [...document.querySelectorAll('article.has-live .host')].map((host) => host.minimapFits ?? 0))
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...running]))
      await openProject()
      await waitUntil(
        () =>
          inPage(() => {
            const tiles = [...document.querySelectorAll('article.has-live')]
            return tiles.length === 10 && tiles.every((tile) => tile.querySelector('.host:not(.waiting) .xterm-screen'))
          }),
        { timeout: 30_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' }
      )
      await pause(500)
      const before = await fits()
      // Wie Ziehen am Fensterrand: 30 Schritte zu je 16 ms, 8 px schmaler.
      await host.window.narrowStepwise(projectName, { steps: 30, by: 8, every: 16 })
      await pause(1_000)
      const after = await fits()
      const perTile = after.map((count, index) => count - before[index])
      console.log('FITS beim Ziehen je Kachel', JSON.stringify(perTile))
      if (isWindows) expect(Math.max(...perTile)).toBeLessThanOrEqual(2)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('bleibt bedienbar, wenn drei Sessions zugleich je 5 MB ausgeben', async () => {
    test.setTimeout(180_000)
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const ids = ['flut0', 'flut1', 'flut2', 'echo0']
    const running = ids.map((id, index) => ({
      sessionId: `00000000-0000-4000-8000-0000000005${String(index).padStart(2, '0')}`,
      id,
      kind: 'background',
      status: 'idle',
      cwd: project,
      startedAt: Date.now()
    }))
    const fixture = (id) => join(e2eRoot, `eingabe-${id}`)
    const echoSession = running[3]?.sessionId
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...running]))
      await openProject()
      await waitUntil(
        () =>
          inPage(() => {
            const tiles = [...document.querySelectorAll('article.has-live')]
            return tiles.length === 4 && tiles.every((tile) => tile.querySelector('.host:not(.waiting) .xterm-screen'))
          }),
        { timeout: 30_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' }
      )
      // Messen: längste Aufgabe der Oberfläche, Verzögerung im Hauptprozess, IPC je Sekunde, Echo.
      await inPage((session) => {
        window.m08 = { tasks: [], echoes: [], data: 0, ended: 0 }
        new PerformanceObserver((list) => window.m08.tasks.push(...list.getEntries().map((e) => e.duration))).observe(
          /** @type {*} */ ({ type: 'longtask' })
        )
        window.m08.echo = async () => {
          for (let i = 0; i < 20; i++) {
            const mark = String.fromCharCode(97 + (i % 26))
            const start = performance.now()
            await new Promise((done) => {
              const stop = window.minimap.terminal.onData(session, ({ data }) => {
                if (!data.includes(mark)) return
                stop()
                done(undefined)
              })
              window.minimap.terminal.write({ sessionId: session, data: mark })
            })
            window.m08.echoes.push(performance.now() - start)
            await new Promise((done) => setTimeout(done, 20))
          }
        }
      }, echoSession)
      await host.measure.terminalTraffic.start(projectName)
      const started = Date.now()
      await Promise.all(ids.slice(0, 3).map((id) => writeFile(`${fixture(id)}-los`, '')))
      await inPage(() => {
        window.m08.echoRun = window.m08.echo()
      })
      // Fertig, wenn jede Flut ihr Ende gezeigt hat.
      // Aus dem Puffer gelesen: Zeilen im DOM gibt es nur unter Windows, unter macOS zeichnet WebGL.
      await waitUntil(
        () =>
          inPage(
            () =>
              [...document.querySelectorAll('article.has-live .host')].filter((host) => {
                const buffer = host.minimapTerminal?.buffer.active
                if (!buffer) return false
                for (let row = Math.max(0, buffer.length - 200); row < buffer.length; row += 1) {
                  if (/ENDE \d+/.test(buffer.getLine(row)?.translateToString(true) ?? '')) return true
                }
                return false
              }).length === 3
          ),
        { timeout: 120_000, interval: 250, timeoutMsg: 'Nicht jede Flut kam bis zum Ende.' }
      )
      const seconds = (Date.now() - started) / 1000
      await inPage(() => window.m08.echoRun)
      const ui = await inPage(() => ({
        longestTaskMs: Math.round(Math.max(0, ...window.m08.tasks)),
        tasksOver50: window.m08.tasks.filter((d) => d > 50).length,
        echoMs: window.m08.echoes.map(Math.round),
        longtask: /** @type {*} */ (PerformanceObserver).supportedEntryTypes.includes('longtask')
      }))
      // `main` heißt hier im Original eine Messung; umbenannt, weil `main` früher der Hauptprozess-Helfer war.
      const mainStats = await host.measure.terminalTraffic.stop()
      const echo = [...ui.echoMs].sort((a, b) => a - b)
      console.log(
        'MESSUNG08',
        JSON.stringify({
          floodSeconds: seconds,
          longtaskSupported: ui.longtask,
          uiLongestTaskMs: ui.longestTaskMs,
          uiTasksOver50: ui.tasksOver50,
          mainMaxDelayMs: mainStats.mainMaxDelayMs,
          mainP99Ms: mainStats.mainP99Ms,
          ipcDataPerSecond: Math.round(mainStats.dataMessages / mainStats.seconds),
          ipcDataTotal: mainStats.dataMessages,
          echoMedianMs: echo[Math.floor(echo.length / 2)],
          echoMaxMs: echo.at(-1)
        })
      )
    } finally {
      await writeFile(agentsFile, agents)
      await Promise.all(ids.slice(0, 3).map((id) => rm(`${fixture(id)}-los`, { force: true })))
    }
  })

  // Zwanzig Kacheln, darunter vier Shells (terminal/42): Auch sie zeichnen mit WebGL, und unter macOS bleibt es unter der Grenze der Kontexte (ADR 0003).
})
