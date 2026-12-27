// Eigenschaft: Was beim Start, im Betrieb und bei einem Absturz der Oberfläche geschieht, steht im
// Protokoll des Hauptprozesses und in der Diagnoseaufzeichnung; nach einem Absturz holt „Neu laden“ die
// Oberfläche zurück. Übernommen aus dem alten Fall 09-diagnose-und-menue (performance/03, Feinschliff 19, testing/54).
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName, sessionTitles } from '../fixtures/fixtures.mjs'
import { e2eRoot, expect, find, inPage, launchedAt, restartApp, test, waitUntil, windows } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { expectMainError, expectRendererError } from '../support/logged-errors.mjs'
import {
  project,
  recordDiagnostics,
  saveDiagnostics,
  sessionHeading,
  showStartPage,
  waitForCalls,
  withDialogs
} from '../support/shared.mjs'
import { nordlicht } from '../support/nordlicht.mjs'

/** Die Zeilen von main.log als Objekte; ohne Datei keine. */
async function logEntries() {
  const text = await readFile(join(await host.paths.logs(), 'main.log'), 'utf8').catch(() => '')
  return text
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))
}

nordlicht(({ openProject, start }) => {
  test.describe('Eigenschaft › Protokoll und Diagnose', () => {
    test('Die Diagnoseaufzeichnung enthält Prozesswerte, Zeitmessungen der Sessions und den Trace von Chromium', async () => {
      test.setTimeout(90_000)
      await test.step('Frisch gestartete App, Umgebung Nordlicht öffnen', async () => {
        // Der vollständige Chromium-Export braucht eine App ohne Teilnehmer aus vorigen Dateien.
        await restartApp()
        await expect(find('h1=Startseite')).toBeVisible({ timeout: 20_000 })
        start.window = windows()[0]
        await openProject()
        await expect(sessionHeading(sessionTitles.review)).toBeVisible()
      })

      const directory = await test.step('Diagnose › Aufzeichnung starten, Sessions abfragen', async () => {
        const folder = await recordDiagnostics()
        expect(await inPage(async () => (await window.minimap.sessions.list()).sessions.length)).toBeGreaterThan(0)
        return folder
      })

      const saved = await test.step('Aufzeichnung beenden: der Export gelingt', async () => {
        const result = await saveDiagnostics(directory)
        expect(result.kind === 'failed' ? result.message : 'gespeichert').toBe('gespeichert')
        return result
      })

      await test.step('operations.jsonl: Prozesswerte, „sessions:list“ und am Ende „stop“', async () => {
        if (saved.kind === 'failed') return
        const { events } = saved
        expect(events.at(-1)).toMatchObject({ kind: 'stop' })
        expect(events.some((event) => event.kind === 'sample' && event.processes.length > 0)).toBe(true)
        expect(events.some((event) => event.kind === 'span' && event.operation === 'sessions:list')).toBe(true)
      })

      await test.step('Der Trace von Chromium liegt bei', async () => {
        if (saved.kind === 'failed') return
        expect(saved.chromium.length).toBeGreaterThan(100)
        expect(saved.chromium[0]).toBe(0x0a)
      })
    })

    test('Der Start schreibt genau eine Zeile „start“ mit seinen Abschnitten ins Protokoll', async () => {
      // Nur die Zeilen dieser App: main.log enthält auch die Zeilen „start“ der Apps davor (testing/27).
      const since = launchedAt() ?? 0
      const starts = async () =>
        (await logEntries()).filter((entry) => entry.operation === 'start' && Date.parse(entry.at) >= since)

      const [line] = await test.step('main.log: genau eine Zeile „start“ seit dem Start dieser App', async () => {
        await waitUntil(async () => (await starts()).length > 0, { timeoutMsg: 'Die Zeile start fehlt in main.log.' })
        const lines = await starts()
        expect(lines).toHaveLength(1)
        return lines
      })

      await test.step('Die Abschnitte ready, window, first-paint und usable sind gemessen, das Fenster nach ready', async () => {
        for (const section of ['ready', 'window', 'first-paint', 'usable']) {
          expect(Number.isFinite(line[section]), section).toBe(true)
          expect(line[section], section).toBeGreaterThanOrEqual(0)
        }
        expect(line.window).toBeGreaterThanOrEqual(line.ready)
      })
    })

    test('Fehler der Oberfläche stehen im Protokoll; nach einem Absturz holt „Neu laden“ sie samt Terminal zurück', async () => {
      // Gewollt: der Fehler und die Ablehnung der Oberfläche, im Protokoll und auf ihrer Konsole, und der Absturz.
      expectMainError({ operation: 'renderer: Nicht abgefangener Fehler', message: 'Probe der Oberfläche' })
      expectMainError({ operation: 'renderer: Unbehandelte Ablehnung', message: 'Probe einer Ablehnung' })
      expectRendererError({ message: 'Probe der Oberfläche' })
      expectRendererError({ message: 'Probe einer Ablehnung' })
      expectMainError({ operation: 'Oberfläche abgestürzt' })
      const agentsFile = join(e2eRoot, 'agents.json')
      const agents = await readFile(agentsFile, 'utf8')
      // Eine Session im Hintergrund, damit eine Kachel ein Terminal zeigt; der Rahmen schreibt agents.json zurück.
      const echo = {
        sessionId: '00000000-0000-4000-8000-000000000019',
        id: 'echo19',
        kind: 'background',
        status: 'idle',
        cwd: project,
        startedAt: Date.now()
      }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), echo]))
      await withDialogs(async ({ message }) => {
        await test.step('Umgebung Nordlicht öffnen: eine Kachel mit Terminal', async () => {
          await openProject()
          // ohne Namen: Die Kachel mit Terminal trägt nur eine Klasse.
          await expect(find('article.has-live')).toBeVisible()
        })

        const logged = (text) => async () => (await logEntries()).find((entry) => entry.message === text)
        await test.step('Ein Fehler und eine Ablehnung, die niemand fängt: beide stehen in main.log', async () => {
          // Würfe aus eingeschleustem Code meldet Chromium der Seite nicht (gemessen), Inline-Skripte sperrt
          // die CSP. Darum löst die Prüfung die Ereignisse selbst aus, wie Chromium es täte: Weg ab dem Listener.
          await inPage(() => {
            window.dispatchEvent(
              new ErrorEvent('error', { error: new Error('Probe der Oberfläche'), message: 'Probe der Oberfläche' })
            )
            const promise = Promise.reject(new Error('Probe einer Ablehnung'))
            promise.catch(() => {})
            window.dispatchEvent(
              new PromiseRejectionEvent('unhandledrejection', { promise, reason: new Error('Probe einer Ablehnung') })
            )
          })
          const error = await waitUntil(logged('Probe der Oberfläche'), {
            timeoutMsg: 'Der Fehler der Oberfläche fehlt in main.log.'
          })
          expect(error.operation).toBe('renderer: Nicht abgefangener Fehler')
          expect(error.frames.length).toBeGreaterThan(0)
          const rejection = await waitUntil(logged('Probe einer Ablehnung'), {
            timeoutMsg: 'Die Ablehnung der Oberfläche fehlt in main.log.'
          })
          expect(rejection.operation).toBe('renderer: Unbehandelte Ablehnung')
        })

        await test.step('Die Oberfläche stürzt ab: das Fenster fragt mit „Neu laden“ vorn', async () => {
          // Der Treiber steht dabei auf der Startseite: Am abgestürzten Tab bliebe er hängen („tab crashed“).
          await showStartPage()
          await host.window.crash(projectName)
          await waitForCalls(message, 1)
          const [, options] = (await message.calls())[0]
          expect(options.message).toBe('Die Ansicht ist abgestürzt')
          expect(options.buttons).toEqual(['Neu laden', 'Fenster schließen'])
          expect(options.defaultId).toBe(0)
        })

        await test.step('main.log nennt den Absturz', async () => {
          const crashed = await waitUntil(
            async () => (await logEntries()).find((entry) => entry.operation === 'Oberfläche abgestürzt'),
            { timeoutMsg: 'Der Absturz fehlt in main.log.' }
          )
          expect(crashed).toBeTruthy()
        })

        await test.step('Neu geladen zeigt das Terminal der Kachel wieder seine Ausgabe', async () => {
          // Die neu geladene Seite liest die Prüfung über den Hauptprozess, der Treiber bleibt auf der Startseite.
          const terminalText = () =>
            host.window
              .evaluateCrashed(
                "(() => { const t = document.querySelector('article.has-live .host')?.minimapTerminal; if (!t) return ''; const b = t.buffer.active; let s = ''; for (let r = 0; r < b.length; r += 1) s += (b.getLine(r)?.translateToString(true) ?? '') + '\\n'; return s })()"
              )
              .catch(() => '')
          const shown = await waitUntil(async () => ((await terminalText()).includes('Echo bereit.') ? 'bereit' : ''), {
            timeout: 20_000,
            timeoutMsg: 'Nach dem Neuladen zeigt das Terminal nichts.'
          })
          expect(shown).toBe('bereit')
        })

        // Die Session wieder weg, bevor der Rahmen weitermacht: Er wartet sonst in einem Fenster der Umgebung, bis der
        // Hauptprozess sie vergessen hat, doch dieses bleibt für Playwright abgestürzt. Das nächste Fenster läse sie
        // aus seiner letzten Abfrage, hängte sie an, und er protokollierte „Keine kurze ID“ (testarchitektur/75).
        await writeFile(agentsFile, agents)
        const listed = `(async () => (await window.minimap.sessions.list()).sessions.some((session) =>
          session.id === '${echo.sessionId}' && session.status !== 'ended') ? 'da' : 'weg')()`
        await waitUntil(async () => (await host.window.evaluateCrashed(listed).catch(() => '')) === 'weg', {
          timeout: 10_000,
          timeoutMsg: 'Der Hauptprozess kennt die Session der Kachel noch.'
        })
      })
    })
  })
})
