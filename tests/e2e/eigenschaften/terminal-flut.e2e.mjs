// Eigenschaft: Geben drei Sessions zugleich je 5 MB aus, kommt jede Flut bis zum Ende, und eine vierte
// Session gibt dabei jedes Echo zurück. Die Messwerte (MESSUNG08) stehen in der Ausgabe. Übernommen aus
// dem alten Fall 05b-raster-anhaengen-und-last (testing/54).
import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName } from '../fixtures/fixtures.mjs'
import { e2eRoot, expect, findAll, inPage, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { project } from '../support/shared.mjs'
import { nordlicht } from '../support/nordlicht.mjs'

const ids = ['flut0', 'flut1', 'flut2', 'echo0']
const sessions = ids.map((id, index) => ({
  sessionId: `00000000-0000-4000-8000-0000000005${String(index).padStart(2, '0')}`,
  id,
  kind: 'background',
  status: 'idle',
  cwd: project,
  startedAt: Date.now()
}))
/** Die Flut einer Session beginnt, wenn diese Datei liegt (terminal-fixture.cjs). */
const start = (id) => join(e2eRoot, `eingabe-${id}-los`)

nordlicht(({ openProject }) => {
  test.describe('Eigenschaft › Flut im Terminal', () => {
    test.afterEach(() => Promise.all(ids.map((id) => rm(start(id), { force: true }))))

    test('Drei Sessions geben je 5 MB aus, jede kommt zum Ende, und die vierte antwortet auf jedes Zeichen', async () => {
      test.setTimeout(180_000)
      await test.step('Drei Fluten und ein Echo im Hintergrund, Umgebung Nordlicht öffnen', async () => {
        const agentsFile = join(e2eRoot, 'agents.json')
        // Der Rahmen nordlicht() schreibt agents.json nach der Prüfung zurück.
        await writeFile(agentsFile, JSON.stringify([...JSON.parse(await readFile(agentsFile, 'utf8')), ...sessions]))
        await openProject()
        await waitUntil(
          () =>
            inPage(() => {
              const tiles = [...document.querySelectorAll('article.has-live')]
              return (
                tiles.length === 4 && tiles.every((tile) => tile.querySelector('.host:not(.waiting) .xterm-screen'))
              )
            }),
          { timeout: 30_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' }
        )
        // ohne Namen: Kacheln mit Terminal tragen nur eine Klasse.
        await expect(findAll('article.has-live')).toHaveCount(4)
      })

      const started = await test.step('Messen beginnt: längste Aufgabe, Hauptprozess, IPC und Echo', async () => {
        await inPage((session) => {
          window.m08 = { tasks: [], echoes: [] }
          new PerformanceObserver((list) => window.m08.tasks.push(...list.getEntries().map((e) => e.duration))).observe(
            /** @type {*} */ ({ type: 'longtask' })
          )
          window.m08.echo = async () => {
            // Die Kennung des Terminals (terminal/77) steht an seiner Fläche, neben der Session.
            const terminalId = /** @type {*} */ (document.querySelector(`[data-terminal-session="${session}"]`))
              ?.dataset.terminal
            for (let i = 0; i < 20; i++) {
              const mark = String.fromCharCode(97 + (i % 26))
              const begin = performance.now()
              await new Promise((done) => {
                const stop = window.minimap.terminal.onData(terminalId, ({ data }) => {
                  if (!data.includes(mark)) return
                  stop()
                  done(undefined)
                })
                window.minimap.terminal.write({ terminalId, data: mark })
              })
              window.m08.echoes.push(performance.now() - begin)
              await new Promise((done) => setTimeout(done, 20))
            }
          }
        }, sessions[3]?.sessionId)
        await host.measure.terminalTraffic.start(projectName)
        expect(await inPage(() => typeof window.m08.echo)).toBe('function')
        return Date.now()
      })

      await test.step('Die drei Fluten laufen los, daneben zwanzig Zeichen an die vierte Session', async () => {
        await Promise.all(ids.slice(0, 3).map((id) => writeFile(start(id), '')))
        await inPage(() => {
          window.m08.echoRun = window.m08.echo()
        })
        expect(await inPage(() => window.m08.echoRun instanceof Promise)).toBe(true)
      })

      await test.step('Jede Flut zeigt ihr Ende', async () => {
        // Der Terminalpuffer bleibt auch beim Neuzeichnen die Quelle für die Zeilen.
        const ended = () =>
          inPage(
            () =>
              [...document.querySelectorAll('article.has-live .host')].filter((host) => {
                const buffer = host.minimapTerminal?.buffer.active
                if (!buffer) return false
                for (let row = Math.max(0, buffer.length - 200); row < buffer.length; row += 1) {
                  if (/ENDE \d+/.test(buffer.getLine(row)?.translateToString(true) ?? '')) return true
                }
                return false
              }).length
          )
        await waitUntil(async () => (await ended()) === 3, {
          timeout: 120_000,
          interval: 250,
          timeoutMsg: 'Nicht jede Flut kam bis zum Ende.'
        })
        expect(await ended()).toBe(3)
      })

      await test.step('Jedes der zwanzig Zeichen kam als Echo zurück', async () => {
        const seconds = (Date.now() - started) / 1000
        await inPage(() => window.m08.echoRun)
        const ui = await inPage(() => ({
          longestTaskMs: Math.round(Math.max(0, ...window.m08.tasks)),
          tasksOver50: window.m08.tasks.filter((d) => d > 50).length,
          echoMs: window.m08.echoes.map(Math.round),
          longtask: /** @type {*} */ (PerformanceObserver).supportedEntryTypes.includes('longtask')
        }))
        const traffic = await host.measure.terminalTraffic.stop()
        const echo = [...ui.echoMs].sort((a, b) => a - b)
        console.log(
          'MESSUNG08',
          JSON.stringify({
            floodSeconds: seconds,
            longtaskSupported: ui.longtask,
            uiLongestTaskMs: ui.longestTaskMs,
            uiTasksOver50: ui.tasksOver50,
            mainMaxDelayMs: traffic.mainMaxDelayMs,
            mainP99Ms: traffic.mainP99Ms,
            ipcDataPerSecond: Math.round(traffic.dataMessages / traffic.seconds),
            ipcDataTotal: traffic.dataMessages,
            echoMedianMs: echo[Math.floor(echo.length / 2)],
            echoMaxMs: echo.at(-1)
          })
        )
        expect(ui.echoMs).toHaveLength(20)
      })
    })
  })
})
