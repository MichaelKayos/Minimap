import { access, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionTitles } from '../fixtures/fixtures.mjs'
import {
  Key,
  expect,
  find,
  findAll,
  holdKey,
  inPage,
  innerText,
  keys,
  releaseKey,
  restartApp,
  test,
  waitUntil,
  e2eRoot
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import {
  project,
  sessionHeading,
  backToGrid,
  rectsOfSession,
  expectLive,
  isWindows,
  isMac,
  withDialogs,
  recordDiagnostics,
  saveDiagnostics,
  capture
} from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test('zeigt das Terminal erst, wenn sein Bild steht, und gibt vorher Getipptes weiter', async () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    try {
      await openProject()
      await holdKey(Key.Alt)
      try {
        await find('button*=Neue Session').click()
      } finally {
        await releaseKey(Key.Alt)
      }
      const form = find('dialog[open]')
      await find('textarea', form).fill('langsamer Start')
      await find('button*=Starten', form).click()
      await expectLive('Session wird gestartet …')
      const before = await rectsOfSession()
      /** Wo die Zeilen der Schrittliste stehen: Keine kommt, geht oder rückt (T6). */
      const stepRows = () =>
        inPage(() =>
          [...document.querySelectorAll('.start-steps .label')].map((label) => {
            const { top, left } = label.getBoundingClientRect()
            return [top, left]
          })
        )
      const rowsBefore = await stepRows()
      expect(rowsBefore).toHaveLength(5)
      // Vor dem ersten Bild getippt: Es geht nicht verloren. Unter Linux schickt
      // der ChromeDriver „ü“ je nach Tastaturbelegung als „[“, darum dort ohne Umlaut.
      const early = process.platform === 'linux' ? 'frueh' : 'früh'
      await keys(early)
      // „Attaching…“ ist schon da, aber noch kein Bild.
      await expectLive('Claude Code wird geladen …')
      expect(await stepRows()).toEqual(rowsBefore)
      await expect(find('.terminal-frame .host.waiting')).toBeAttached()
      // Ein Klick auf die Schritte nimmt dem Terminal nicht die Tastatur (T3).
      await find('.start-steps .steps').click()
      await keys(' klick')
      await expect(find('.start-steps .typed')).toHaveText(`${early} klick`, innerText)
      await capture('start-erstes-bild')
      await expect(find('.start-steps')).not.toBeAttached()
      // Der Abschluss steht im Live-Bereich, auch wenn die Schritte schon weg sind (T17).
      await expectLive('Session bereit')
      await expect(find('.terminal-frame .host:not(.waiting)')).toBeAttached()
      await expect(find('.fullscreen:not(.hidden) .bar .status-word')).not.toHaveText('startet', innerText)
      expect(await rectsOfSession()).toEqual(before)
      const fixture = join(e2eRoot, 'eingabe-langsam')
      await waitUntil(async () => (await readFile(fixture, 'utf8').catch(() => '')).includes('klick'))
      expect(await readFile(fixture, 'utf8')).toContain(`\x1b[200~${early} klick\x1b[201~`)
      // Steht das Bild, liegt der Fokus im Terminal.
      expect(await inPage(() => !!document.activeElement?.closest('.terminal-frame .xterm'))).toBe(true)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('zeigt den Grund, wenn attach vor dem ersten Bild endet, und versucht es erneut', async () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const failing = {
      sessionId: '00000000-0000-4000-8000-000000000003',
      id: 'scheitert01',
      kind: 'background',
      status: 'idle',
      cwd: project,
      startedAt: Date.now()
    }
    const alert = () => find('.start-steps .failure .reason')
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), failing]))
      await openProject()
      // Genau diese Kachel: Vom Fall davor kann noch ein Terminal offen sein.
      await find(
        '//article[.//h2[normalize-space(.)="Startseite entwerfen"]]//button[contains(@class,"open-session")]'
      ).click()
      // Der Grund aus dem Terminal steht am Schritt, ohne „Attaching…“ (T8).
      await expect(alert()).toContainText('Fehler: keine Verbindung zur Session.', innerText)
      await expect(alert()).toContainText('Später erneut versuchen.', innerText)
      await expect(alert()).not.toContainText('Attaching', innerText)
      await capture('anhaengen-gescheitert')
      // „Erneut versuchen“ zeigt wieder die Schritte (T2), dann wieder Meldung und Knopf.
      await find('button=Erneut versuchen', find('.start-steps')).click()
      await expect(alert()).not.toBeAttached()
      await expect(find('.start-steps li.running')).toBeVisible()
      await expect(alert()).toContainText('Fehler: keine Verbindung zur Session.', innerText)
      await expect(find('button=Erneut versuchen', find('.start-steps'))).toBeVisible()
    } finally {
      await writeFile(agentsFile, agents)
      // Wer das Vollbild verlässt, schließt das gescheiterte Terminal.
      await backToGrid()
      await expect(
        find('//article[.//h2[normalize-space(.)="Startseite entwerfen"]][contains(@class,"has-live")]')
      ).not.toBeAttached()
    }
  })

  test('zeigt auf der Kachel, wenn attach scheitert, und hängt über den Knopf neu an', async () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const failing = {
      sessionId: '00000000-0000-4000-8000-000000000003',
      id: 'scheitert02',
      kind: 'background',
      status: 'idle',
      cwd: project,
      startedAt: Date.now()
    }
    const fixture = join(e2eRoot, `eingabe-${failing.id}`)
    const surface = () =>
      find('//article[.//h2[normalize-space(.)="Startseite entwerfen"]]//div[contains(@class,"surface")]')
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), failing]))
      await openProject()
      await expect(surface()).toContainText('Verbinden gescheitert', innerText)
      await expect(find('button=Erneut versuchen', surface())).toBeVisible()
      await capture('kachel-gescheitert')
      // Der Knopf hängt neu an: Das nachgebaute attach läuft wieder.
      await rm(fixture)
      await find('button=Erneut versuchen', surface()).click()
      await waitUntil(
        () =>
          readFile(fixture).then(
            () => true,
            () => false
          ),
        { timeoutMsg: 'Der Knopf hat nicht neu angehängt.' }
      )
      // Es geht im Raster weiter, ohne ins Vollbild zu springen.
      await expect(find('.terminal-frame')).not.toBeVisible()
      await expect(surface()).toContainText('Verbinden gescheitert', innerText)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  // Nur unter Windows laufen die Terminals in einem eigenen Helfer.
  ;(isWindows ? test : test.skip)(
    'versucht nach einem Absturz des Helfers erneut anzuhängen und bleibt ohne Exit-Nachweis belegt (terminal/70)',
    async () => {
      const agentsFile = join(e2eRoot, 'agents.json')
      const agents = await readFile(agentsFile, 'utf8')
      const running = Array.from({ length: 3 }, (_, index) => ({
        sessionId: `00000000-0000-4000-8000-0000000003${String(index).padStart(2, '0')}`,
        id: `helfer${index}`,
        kind: 'background',
        status: 'idle',
        cwd: project,
        startedAt: Date.now()
      }))
      const fixtures = running.map(({ id }) => join(e2eRoot, `eingabe-${id}`))
      const spawnMarkers = () =>
        Promise.all(
          fixtures.map((file) =>
            readFile(file).then(
              () => true,
              (error) => {
                if (error.code !== 'ENOENT') throw error
                return false
              }
            )
          )
        )
      const allShown = () =>
        inPage(() => {
          const tiles = [...document.querySelectorAll('article.has-live')]
          return (
            tiles.length === 3 &&
            tiles.every(
              (tile) => tile.querySelector('.host:not(.waiting) .xterm-screen') && !tile.querySelector('.surface')
            )
          )
        })
      try {
        await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...running]))
        await openProject()
        await waitUntil(async () => (await spawnMarkers()).every(Boolean))
        await waitUntil(allShown, { timeout: 30_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' })
        await Promise.all(fixtures.map((file) => rm(file)))
        // Wie oft der Hinweis erscheint: Er soll einmal kommen, nicht je Terminal.
        const notice = 'Verbindung zu den Terminals war kurz weg'
        await inPage((notice) => {
          window.minimapNotices = 0
          let shown = false
          const observer = new MutationObserver(() => {
            const now = !!document.querySelector('.operation-stack .window-notice')?.textContent?.includes(notice)
            if (now && !shown) window.minimapNotices += 1
            shown = now
          })
          observer.observe(document.body, { childList: true, subtree: true, characterData: true })
          window.addEventListener('minimap-test-stop-notices', () => observer.disconnect(), { once: true })
        }, notice)
        const killed = await host.process.kill('Minimap ConPTY')
        expect(killed).toBe(true)
        await expect(find('.operation-stack .window-notice')).toContainText(notice, innerText)
        // Die Schaltflächen erscheinen erst, wenn die automatischen Versuche fehlgeschlagen sind.
        await expect(findAll('article.has-live .surface.failed button')).toHaveText(
          running.map(() => 'Erneut versuchen'),
          { ...innerText, timeout: 30_000 }
        )
        expect(await spawnMarkers()).toEqual(running.map(() => false))

        // Ein neuer ausdrücklicher Versuch liefert erneut das bestehende Busy-Ergebnis.
        const retried = await inPage(
          (ids) =>
            Promise.all(
              ids.map((sessionId) =>
                window.minimap.terminal.attach({
                  sessionId,
                  size: { cols: 80, rows: 24 },
                  connection: crypto.randomUUID()
                })
              )
            ),
          running.map(({ sessionId }) => sessionId)
        )
        expect(retried).toEqual(
          running.map(() => ({
            ok: false,
            failure: { kind: 'busy', message: 'Die Terminalverbindung ließ sich nicht vollständig trennen.' }
          }))
        )
        expect(await spawnMarkers()).toEqual(running.map(() => false))
        expect(await inPage(() => window.minimapNotices)).toBe(1)
        await find('.operation-stack .window-notice button').click()
        await expect(find('.operation-stack .window-notice')).not.toBeAttached()
      } finally {
        await inPage(() => window.dispatchEvent(new Event('minimap-test-stop-notices'))).catch(() => {})
        await writeFile(agentsFile, agents)
      }
    }
  )

  test('zeigt im Vollbild „Neu verbinden“, wenn attach mit Fehler endet, und verbindet damit neu', async () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const broken = {
      sessionId: '00000000-0000-4000-8000-000000000003',
      id: 'kaputt06',
      kind: 'background',
      status: 'idle',
      cwd: project,
      startedAt: Date.now()
    }
    const fixture = join(e2eRoot, `eingabe-${broken.id}`)
    const banner = () => find('.terminal-frame .lost')
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), broken]))
      await openProject()
      await find(
        '//article[.//h2[normalize-space(.)="Startseite entwerfen"]]//button[contains(@class,"open-session")]'
      ).click()
      await waitUntil(() =>
        readFile(fixture).then(
          () => true,
          () => false
        )
      )
      await expect(find('.terminal-frame .host:not(.waiting)')).toBeAttached()
      await rm(fixture)
      await expect(banner()).toContainText('Code 1', innerText)
      await capture('vollbild-beendet')
      await find('button=Neu verbinden', banner()).click()
      await waitUntil(
        () =>
          readFile(fixture).then(
            () => true,
            () => false
          ),
        { timeoutMsg: '„Neu verbinden“ hat nicht neu angehängt.' }
      )
      await expect(banner()).not.toBeAttached()
      await expect(find('.terminal-frame .host:not(.waiting)')).toBeAttached()
    } finally {
      await writeFile(agentsFile, agents)
      await backToGrid()
    }
  })

  test('zeigt Fortschritt und Ergebnis beim Beenden einer Session', async () => {
    test.setTimeout(90_000)
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = {
      sessionId: '00000000-0000-4000-8000-000000000003',
      id: 'feedback-stop',
      kind: 'background',
      status: 'idle',
      cwd: project,
      startedAt: Date.now()
    }
    let traceSaved = false
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await withDialogs(async ({ message }) => {
        const directory = await recordDiagnostics()
        await openProject()
        // Erst wenn ihr Terminal anhängt, läuft sie hier sicher im Hintergrund.
        const fixture = join(e2eRoot, `eingabe-${running.id}`)
        await waitUntil(() =>
          readFile(fixture).then(
            () => true,
            () => false
          )
        )
        await sessionHeading(sessionTitles.finished).click()
        // Beenden steht im ⋯-Menü der Kopfzeile (app-rahmen/38).
        const more = find('header.bar button.pane-more')
        const stop = find('[role="menuitem"]=Beenden')
        await more.click()
        await expect(stop).toBeEnabled()
        await keys(Key.Escape)
        // Die Rückfrage steht in der Oberfläche, nicht als Meldung des Systems.
        const question = find('dialog.stop-question')
        if (isWindows) {
          await more.click()
          await stop.click()
          await expect(question).toBeVisible()
          await expect(find('h1', question)).toContainText('beenden?', innerText)
          await find('button.cancel', question).click()
          await expect(question).not.toBeAttached()
          await more.click()
          await expect(stop).toBeEnabled()
          await keys(Key.Escape)
          await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
        }
        await more.click()
        await stop.click()
        if (isWindows) await find('button.confirm', question).click()
        await expect(find('.operation-stack')).toContainText('Claude Code beendet die Session', innerText)
        await expect(find('.operation-stack')).toContainText('Session beendet', innerText)
        expect(await message.calls()).toEqual([])
        const { trace, events } = await saveDiagnostics(directory)
        traceSaved = await access(join(trace, 'chromium.pftrace')).then(
          () => true,
          () => false
        )
        expect(events.at(-1)).toMatchObject({ kind: 'stop' })
        const operations = events
          .filter(({ operation }) => operation?.startsWith('sessions:stop.'))
          .map(({ operation }) => operation)
        expect(operations).toEqual(
          isWindows
            ? ['sessions:stop.detach', 'sessions:stop.verify', 'sessions:stop.cli']
            : ['sessions:stop.lookup', 'sessions:stop.detach', 'sessions:stop.verify', 'sessions:stop.cli']
        )
      })
    } finally {
      await writeFile(agentsFile, agents)
    }
    // Nach einem Teil-Export kann Chromium noch belegt sein. Der nächste Fall braucht eine freie Aufzeichnung.
    if (!traceSaved) {
      await restartApp()
      await expect(find('h1=Startseite')).toBeVisible({ timeout: 20_000 })
    }
  })

  test('zeigt die Farben aus claude attach und stellt xterm.js auf die Plattform ein', async () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = {
      sessionId: '00000000-0000-4000-8000-000000000003',
      id: 'farbe01',
      kind: 'background',
      status: 'idle',
      cwd: project,
      startedAt: Date.now()
    }
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await openProject()
      // Erst wenn die Kachel ihr Terminal hat, läuft die Session aus Sicht der App.
      await expect(find('article.has-live')).toBeVisible()
      await find('article.has-live').click()
      await expect(find('.pane:not(.preview)')).toBeVisible()
      /** Die Zelle mit dem „F“ der farbigen Zeile und die Einstellungen des Terminals. */
      const look = () =>
        inPage(() => {
          const terminal = document.querySelector('.pane:not(.preview) .host')?.minimapTerminal
          if (!terminal) return undefined
          const buffer = terminal.buffer.active
          for (let row = 0; row < buffer.length; row += 1) {
            const line = buffer.getLine(row)
            const column = line?.translateToString().indexOf('Farbe') ?? -1
            if (column < 0) continue
            const cell = line.getCell(column)
            return {
              rgb: cell.isFgRGB(),
              color: cell.getFgColor(),
              windowsPty: terminal.options.windowsPty ?? null,
              font: terminal.options.fontFamily,
              foreground: terminal.options.theme?.foreground
            }
          }
          return undefined
        })
      await waitUntil(async () => !!(await look()), { timeoutMsg: 'Die farbige Zeile kam nicht an.' })
      const seen = await look()
      expect(seen).toMatchObject({ rgb: true, color: 0xd77757, foreground: '#ebeff5' })
      if (isWindows) {
        expect(seen.windowsPty).toEqual({ backend: 'conpty', buildNumber: expect.any(Number) })
        expect(seen.windowsPty.buildNumber).toBeGreaterThan(0)
        expect(seen.font).toMatch(/^"Cascadia Mono"/)
      } else {
        // Nicht gesetzt: Es bleibt die Vorgabe von xterm.js, ein leeres Objekt.
        expect(seen.windowsPty).toEqual({})
        // Unter Linux gibt es Menlo nicht, die App bringt Cascadia Mono mit.
        expect(seen.font).toMatch(isMac ? /^Menlo/ : /^"Cascadia Mono"/)
      }
    } finally {
      await writeFile(agentsFile, agents)
    }
  })
})
