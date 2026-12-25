// Eigenschaft: Eine Shell, die ohne Pause ausgibt (5 MB, oder ohne Ende wie yes), hält weder Fenster noch
// andere Shells noch den Helfer auf; Speicher und Echo bleiben in Grenzen, ^C wirkt sofort, und die Shell
// übersteht das Neuladen mitten in einer angehaltenen Flut (terminal/42, 48). Die Messwerte (MESSUNG42…)
// stehen in der Ausgabe. Übernommen aus dem alten Fall 28-shell-oeffnen (testing/52, testing/54); die Shell ist
// `tests/e2e/fixtures/fake-shell.cjs`, das Öffnen einer Shell prüft Job 11.
import { byRole, expect, find, findAll, inPage, pause, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { projectName } from '../fixtures/fixtures.mjs'
import { nordlicht } from '../support/nordlicht.mjs'
import { backToGrid } from '../support/shared.mjs'

/** Die letzten Zeilen in den Puffern der Shells in den Feldern, als Text. */
const screenOf = () =>
  inPage(() =>
    [...document.querySelectorAll('.shell-pane .stage .host')]
      .map((host) => {
        const buffer = host.minimapTerminal?.buffer.active
        if (!buffer) return ''
        const rows = []
        for (let row = Math.max(0, buffer.length - 60); row < buffer.length; row += 1) {
          rows.push(buffer.getLine(row)?.translateToString(true) ?? '')
        }
        return rows.join('\n')
      })
      .join('\n')
  )

/**
 * Die Kennungen der Terminals der Shells (terminal/77), in der Reihenfolge ihrer Erstellung; sie bleiben
 * über das Neuladen (terminal/48).
 */
const terminalIds = async () => (await inPage(() => window.minimap.shell.kept())).map(({ terminalId }) => terminalId)
// ohne Namen: Der Knopf „Neues Terminal“ steht neben „Neue Session“ und heißt wie der Eintrag im Menü.
const newShell = () => find('.new-actions button.new-terminal')
// ohne Namen: Das Feld einer Shell hat keinen Namen, nur ihr Terminal.
const shellField = () => find('section[data-pane]:has(.shell-pane)')
const besidePopup = () => byRole('dialog', 'Daneben öffnen')
const write = (terminalId, data) => inPage((args) => window.minimap.terminal.write(args), { terminalId, data })

/**
 * Zwei Shells nebeneinander, beide mit Eingabezeile; gibt die Kennungen ihrer Terminals. Die erste steht
 * allein im losen Tab, eine zweite von dort ersetzte sie (app-rahmen/92); „Daneben“ → „Neues Terminal“ →
 * „Rechts öffnen“ teilt den losen Tab und macht ihn zum Workspace-Tab.
 */
async function twoShells() {
  await newShell().click()
  await waitUntil(async () => (await screenOf()).includes('fake$'))
  await byRole('button', 'Daneben', shellField()).click()
  // ohne Namen: Die Karte „Neues Terminal“ trägt ihre Art nur als Attribut.
  await find('[data-new="shell"]', besidePopup()).click()
  await byRole('button', 'Rechts öffnen', besidePopup()).click()
  // ohne Namen: Das Feld einer Shell hat keinen Namen, nur ihr Terminal.
  await expect(findAll('.shell-pane').filter({ visible: true })).toHaveCount(2)
  await waitUntil(async () => (await screenOf()).split('fake$').length > 2)
  await waitUntil(async () => (await terminalIds()).length === 2)
  return terminalIds()
}

nordlicht(({ openProject }) => {
  test.describe('Eigenschaft › Shell unter Last', () => {
    test('5 MB in einer Shell: die andere gibt jedes Echo zurück, das Fenster bleibt bedienbar', async () => {
      const [first, second] = await test.step('Umgebung Nordlicht öffnen, zwei Shells nebeneinander', async () => {
        await openProject()
        const ids = await twoShells()
        expect(ids).toHaveLength(2)
        return ids
      })

      await test.step('Messen beginnt: längste Aufgabe, Hauptprozess, IPC und Echo der zweiten Shell', async () => {
        await inPage((id) => {
          window.m42 = { tasks: [], echoes: [] }
          new PerformanceObserver((list) => window.m42.tasks.push(...list.getEntries().map((e) => e.duration))).observe(
            /** @type {*} */ ({ type: 'longtask' })
          )
          window.m42.echo = async () => {
            for (let i = 0; i < 20; i++) {
              const mark = String.fromCharCode(97 + (i % 26))
              const start = performance.now()
              await new Promise((done) => {
                const stop = window.minimap.terminal.onData(id, ({ data }) => {
                  if (!data.includes(mark)) return
                  stop()
                  done(undefined)
                })
                window.minimap.terminal.write({ terminalId: id, data: mark })
              })
              window.m42.echoes.push(performance.now() - start)
              await new Promise((done) => setTimeout(done, 20))
            }
          }
        }, second)
        await host.measure.terminalTraffic.start(projectName)
        expect(await inPage(() => typeof window.m42.echo)).toBe('function')
      })

      const started = Date.now()
      await test.step('„flut“ in der ersten Shell, zwanzig Zeichen an die zweite: die Flut kommt bis zum Ende', async () => {
        await write(first, 'flut\r')
        await inPage(() => {
          window.m42.echoRun = window.m42.echo()
        })
        // Der Terminalpuffer bleibt auch beim Neuzeichnen die Quelle für die Zeilen.
        await waitUntil(async () => /ENDE \d+/.test(await screenOf()), {
          timeout: 120_000,
          interval: 250,
          timeoutMsg: 'Die Flut kam nicht bis zum Ende.'
        })
        expect(await screenOf()).toMatch(/ENDE \d+/)
      })

      await test.step('Jedes Echo kam, und das Fenster antwortet', async () => {
        const seconds = (Date.now() - started) / 1000
        await inPage(() => window.m42.echoRun)
        const ui = await inPage(() => ({
          longestTaskMs: Math.round(Math.max(0, ...window.m42.tasks)),
          tasksOver50: window.m42.tasks.filter((d) => d > 50).length,
          echoMs: window.m42.echoes.map(Math.round),
          longtask: /** @type {*} */ (PerformanceObserver).supportedEntryTypes.includes('longtask')
        }))
        const traffic = await host.measure.terminalTraffic.stop()
        const echo = [...ui.echoMs].sort((a, b) => a - b)
        console.log(
          'MESSUNG42',
          JSON.stringify({
            floodMegabytes: 5,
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
        await expect(find('.shell-pane')).toBeVisible()
      })
    })

    test('Neu laden mitten in einer angehaltenen Flut: die Shell bleibt, und eine neue meldet sich', async () => {
      // Unter Windows der Weg über den Helfer und echtes ConPTY: Mit voller Leitung kann das Schließen
      // hängen und mit ihm jedes Terminal (terminal/42). Der Helfer liest darum vor dem kill weiter.
      const [projectWindow, flooding] = await test.step('Umgebung Nordlicht öffnen, eine Shell', async () => {
        const opened = await openProject()
        await newShell().click()
        await waitUntil(async () => (await screenOf()).includes('fake$'))
        const [id] = await terminalIds()
        expect(id).toBeDefined()
        return [opened, id ?? '']
      })

      await test.step('„endlos“ in der Shell: sie gibt aus', async () => {
        await write(flooding, 'endlos\r')
        await waitUntil(async () => (await screenOf()).includes('y'))
        expect(await screenOf()).toContain('y')
      })

      const reloaded =
        await test.step('2 s ohne Zeichnen, dann neu laden: die Shell mit der Flut ist noch da', async () => {
          // 2 s ohne Zeichnen und ohne Bestätigung: Der Hauptprozess hält die PTY an, die Leitung läuft voll.
          // Gleich danach das Neuladen. Seit terminal/48 endet die Shell dabei nicht mehr: Sie liest ohne
          // Fenster weiter (Flusskontrolle `reset`). Das Beenden einer angehaltenen PTY prüfen `host.test.ts`
          // und die Konformitätsfälle.
          await inPage(() =>
            setTimeout(() => {
              const end = performance.now() + 2_000
              while (performance.now() < end) {
                // Das Fenster ist beschäftigt.
              }
              location.reload()
            })
          )
          // Das Neuladen beginnt erst nach dem beschäftigten Fenster; vorher hätte waitForLoadState die alte Seite.
          await pause(2_500)
          await projectWindow.waitForLoadState('domcontentloaded')
          const at = Date.now()
          await waitUntil(async () => (await terminalIds()).includes(flooding), {
            timeout: 15_000,
            timeoutMsg: 'Die Shell hat das Neuladen nicht überstanden.'
          })
          expect(await terminalIds()).toContain(flooding)
          return at
        })

      await test.step('Zurück zum Raster, neue Shell: sie meldet sich, der Helfer hängt nicht', async () => {
        // Nach dem Neuladen steht die Shell wieder vorn in ihrem Tab (app-rahmen/95); „Neues Terminal“ ist im Raster.
        await backToGrid()
        await expect(newShell()).toBeEnabled({ timeout: 15_000 })
        await newShell().click()
        await waitUntil(async () => (await screenOf()).includes('fake$'), {
          timeout: 10_000,
          timeoutMsg: 'Nach dem Neuladen meldet sich keine Shell: Der Helfer hängt.'
        })
        console.log('MESSUNG42-NEULADEN', JSON.stringify({ shellAfterReloadMs: Date.now() - reloaded }))
        expect(await screenOf()).toContain('fake$')
      })
    })

    test('Eine Shell ohne Ende (wie yes): Echo, Ereignisschleifen und Speicher bleiben in Grenzen, ^C wirkt sofort', async () => {
      // Länger messen: MINIMAP_E2E_SHELL_SECONDS, etwa 60.
      const seconds = Number(process.env['MINIMAP_E2E_SHELL_SECONDS'] ?? 15)
      test.setTimeout((seconds + 90) * 1000)
      const [busy, echoing] = await test.step('Umgebung Nordlicht öffnen, zwei Shells nebeneinander', async () => {
        await openProject()
        const ids = await twoShells()
        expect(ids).toHaveLength(2)
        return ids
      })

      const before = await test.step('Messen beginnt: Speicher, Echo der zweiten Shell, Hauptprozess', async () => {
        await inPage((id) => {
          window.m42y = { tasks: [], echoes: [], heap: [] }
          new PerformanceObserver((list) =>
            window.m42y.tasks.push(...list.getEntries().map((e) => e.duration))
          ).observe(/** @type {*} */ ({ type: 'longtask' }))
          /** Ein Zeichen an die zweite Shell und die Zeit bis zum Echo; ohne Echo binnen 5 s zählt es als 5 s. */
          window.m42y.echoOnce = (mark) =>
            new Promise((done) => {
              const start = performance.now()
              const timer = setTimeout(() => finish(5_000), 5_000)
              const finish = (ms) => {
                clearTimeout(timer)
                stop()
                done(ms)
              }
              const stop = window.minimap.terminal.onData(id, ({ data }) => {
                if (data.includes(mark)) finish(performance.now() - start)
              })
              window.minimap.terminal.write({ terminalId: id, data: mark })
            })
        }, echoing)
        const memory = await host.measure.memory()
        await host.measure.terminalTraffic.start(projectName)
        expect(memory.mainRssMb).toBeGreaterThan(0)
        return memory
      })

      const samples = []
      await test.step(`„endlos“ in der ersten Shell, ${seconds} s lang ein Zeichen alle 200 ms an die zweite`, async () => {
        await write(busy, 'endlos\r')
        const started = Date.now()
        let index = 0
        while (Date.now() - started < seconds * 1000) {
          const mark = String.fromCharCode(97 + (index++ % 26))
          await inPage(async (mark) => {
            window.m42y.echoes.push(await window.m42y.echoOnce(mark))
            const memory = /** @type {*} */ (performance).memory
            if (memory) window.m42y.heap.push(memory.usedJSHeapSize)
          }, mark)
          if (index % 10 === 0) samples.push(await host.measure.memory())
          await new Promise((done) => setTimeout(done, 200))
        }
        expect(index).toBeGreaterThan(0)
      })

      const traffic = await host.measure.terminalTraffic.stop()
      const during = await host.measure.memory()
      const stopMs = await test.step('^C mitten in der Flut: die Shell hört binnen 2 s auf', async () => {
        const stopped = Date.now()
        await write(busy, '\x03')
        await waitUntil(async () => (await screenOf()).includes('ENDLOS ENDE'), {
          timeout: 60_000,
          interval: 100,
          timeoutMsg: 'Die Shell ohne Ende hörte auf ^C nicht auf.'
        })
        const ms = Date.now() - stopped
        // Mit Flusskontrolle liegt kaum Ausgabe unterwegs: ^C zeigt sich nach Millisekunden, ohne nach 4–5 s
        // (gemessen 2026-12-10 unter Windows: 60 s Flut, ohne 4,3 s, mit 0,14 s).
        expect(ms).toBeLessThan(2_000)
        return ms
      })

      await test.step('Echo, längste Aufgabe, Hauptprozess und Speicher bleiben in losen Grenzen', async () => {
        const ui = await inPage(() => ({
          tasks: window.m42y.tasks,
          echoes: window.m42y.echoes.map(Math.round),
          heapMb: window.m42y.heap.map((bytes) => Math.round(bytes / 1024 / 1024))
        }))
        const echo = [...ui.echoes].sort((a, b) => a - b)
        const p95 = echo[Math.floor(echo.length * 0.95)] ?? 0
        const result = {
          seconds,
          longestTaskMs: Math.round(Math.max(0, ...ui.tasks)),
          tasksOver50: ui.tasks.filter((d) => d > 50).length,
          mainMaxDelayMs: traffic.mainMaxDelayMs,
          mainP99Ms: traffic.mainP99Ms,
          ipcDataPerSecond: Math.round(traffic.dataMessages / traffic.seconds),
          echoCount: echo.length,
          echoMedianMs: echo[Math.floor(echo.length / 2)],
          echoP95Ms: p95,
          echoMaxMs: echo.at(-1),
          stopAfterCtrlCMs: stopMs,
          rendererHeapMb: ui.heapMb.filter((_, i, all) => i === 0 || i === all.length - 1),
          memoryBefore: before,
          memorySamples: samples,
          memoryDuring: during
        }
        console.log('MESSUNG42-ENDLOS', JSON.stringify(result))
        const tab = (memory) => memory.byType['Tab'] ?? 0
        // Lose Grenzen: bedienbar und ohne Speicher, der mit der Zeit immer weiter wächst.
        expect(p95).toBeLessThan(1_000)
        expect(result.longestTaskMs).toBeLessThan(1_000)
        expect(result.mainMaxDelayMs).toBeLessThan(500)
        expect(during.mainRssMb - before.mainRssMb).toBeLessThan(300)
        expect(tab(during) - tab(before)).toBeLessThan(300)
      })
    })
  })
})
