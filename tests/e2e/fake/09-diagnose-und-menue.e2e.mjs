import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName, sessionTitles } from '../fixtures/fixtures.mjs'
import {
  expect,
  find,
  inPage,
  launchedAt,
  restartApp,
  switchTo,
  test,
  waitUntil,
  windows,
  e2eRoot
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import {
  project,
  sessionHeading,
  switchToNewWindow,
  showStartPage,
  withDialogs,
  waitForCalls,
  recordDiagnostics,
  saveDiagnostics
} from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject, start }) => {
  test('speichert eine Diagnoseaufzeichnung mit Prozesswerten und Session-Zeitmessungen', async () => {
    test.setTimeout(90_000)
    // Der vollständige Chromium-Export braucht eine App ohne Teilnehmer aus vorigen Fällen.
    await restartApp()
    await expect(find('h1=Startseite')).toBeVisible({ timeout: 20_000 })
    start.window = windows()[0]
    await openProject()
    await expect(sessionHeading(sessionTitles.review)).toBeVisible()
    // Das Startfenster ist jetzt geschlossen. Während des Trace bleibt derselbe
    // Renderer beteiligt, auch wenn Chromium einen Fensterwechsel langsam abbaut.
    const directory = await recordDiagnostics()
    const count = await inPage(async () => (await window.minimap.sessions.list()).sessions.length)
    expect(count).toBeGreaterThan(0)
    const { trace, events } = await saveDiagnostics(directory)
    expect(events.some((event) => event.kind === 'sample' && event.processes.length > 0)).toBe(true)
    expect(events.some((event) => event.kind === 'span' && event.operation === 'sessions:list')).toBe(true)
    const chromium = await readFile(join(trace, 'chromium.pftrace'))
    expect(chromium.length).toBeGreaterThan(100)
    expect(chromium[0]).toBe(0x0a)
  })

  test('schreibt beim Start genau eine Zeile start mit den Abschnitten ins Protokoll (technik/151)', async () => {
    const logs = await host.paths.logs()
    // Nur die Zeilen dieser App: Nach einem gescheiterten Fall davor startet Playwright sie neu,
    // und main.log enthält auch die Zeilen start der Apps davor (technik/159).
    const since = launchedAt()
    const starts = async () => {
      const text = await readFile(join(logs, 'main.log'), 'utf8').catch(() => '')
      return text
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line))
        .filter((entry) => entry.operation === 'start' && Date.parse(entry.at) >= (since ?? 0))
    }
    await waitUntil(async () => (await starts()).length > 0, { timeoutMsg: 'Die Zeile start fehlt in main.log.' })
    const lines = await starts()
    expect(lines).toHaveLength(1)
    for (const section of ['ready', 'window', 'first-paint', 'usable']) {
      expect(Number.isFinite(lines[0][section]), section).toBe(true)
      expect(lines[0][section], section).toBeGreaterThanOrEqual(0)
    }
    expect(lines[0].window).toBeGreaterThanOrEqual(lines[0].ready)
  })

  test('protokolliert Fehler der Oberfläche und bietet nach einem Absturz „Neu laden“ (Feinschliff 19)', async () => {
    const logs = await host.paths.logs()
    const entries = async () => {
      const text = await readFile(join(logs, 'main.log'), 'utf8').catch(() => '')
      return text
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line))
    }
    // Eine Session im Hintergrund, damit eine Kachel ein Terminal zeigt.
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    await writeFile(
      agentsFile,
      JSON.stringify([
        ...JSON.parse(agents),
        {
          sessionId: '00000000-0000-4000-8000-000000000019',
          id: 'echo19',
          kind: 'background',
          status: 'idle',
          cwd: project,
          startedAt: Date.now()
        }
      ])
    )
    try {
      await withDialogs(async ({ message }) => {
        await openProject()
        await expect(find('article.has-live')).toBeVisible()

        // Ein Fehler, den in der Oberfläche niemand fängt, steht im Protokoll des Hauptprozesses.
        // Würfe und Ablehnungen aus Code, den WebDriver einschleust, meldet Chromium der Seite
        // nicht (gemessen), Inline-Skripte sperrt die CSP. Darum löst der Fall die Ereignisse
        // selbst aus, wie Chromium es bei einem Fehler der App täte: Weg ab dem Listener.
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
        const logged = (message) => async () => (await entries()).find((entry) => entry.message === message)
        await waitUntil(logged('Probe der Oberfläche'), { timeoutMsg: 'Der Fehler der Oberfläche fehlt in main.log.' })
        await waitUntil(logged('Probe einer Ablehnung'), {
          timeoutMsg: 'Die Ablehnung der Oberfläche fehlt in main.log.'
        })
        const reported = await logged('Probe der Oberfläche')()
        expect(reported.operation).toBe('renderer: Nicht abgefangener Fehler')
        expect(reported.frames.length).toBeGreaterThan(0)
        expect((await logged('Probe einer Ablehnung')()).operation).toBe('renderer: Unbehandelte Ablehnung')

        // Absturz: Das Fenster fragt, „Neu laden“ holt die Oberfläche samt Terminals zurück.
        // Der Treiber steht dabei auf der Startseite: Am abgestürzten Tab bliebe er hängen („tab crashed“).
        await showStartPage()
        // Unter Linux schreibt ein Absturz erst einen Core-Dump (etwa an systemd-coredump),
        // das dauert Sekunden bis Minuten. Ein beendeter Renderer meldet sich sofort
        // („killed“), und die App behandelt jedes Ende außer „clean-exit“ gleich.
        await host.window.crash(projectName, { kill: process.platform === 'linux' })
        await waitForCalls(message, 1)
        const [, options] = (await message.calls())[0]
        expect(options.message).toBe('Die Ansicht ist abgestürzt')
        expect(options.buttons).toEqual(['Neu laden', 'Fenster schließen'])
        expect(options.defaultId).toBe(0)
        await waitUntil(async () => (await entries()).some((entry) => entry.operation === 'Oberfläche abgestürzt'), {
          timeoutMsg: 'Der Absturz fehlt in main.log.'
        })

        // Die neu geladene Seite liest der Fall über den Hauptprozess, der Treiber bleibt auf der Startseite.
        const terminalText = () =>
          host.window
            .evaluateCrashed(
              "(() => { const t = document.querySelector('article.has-live .host')?.minimapTerminal; if (!t) return ''; const b = t.buffer.active; let s = ''; for (let r = 0; r < b.length; r += 1) s += (b.getLine(r)?.translateToString(true) ?? '') + '\\n'; return s })()"
            )
            .catch(() => '')
        await waitUntil(async () => (await terminalText()).includes('Echo bereit.'), {
          timeout: 20_000,
          timeoutMsg: 'Nach dem Neuladen zeigt das Terminal nichts.'
        })
      })
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('hat ein deutsches Menü, feste Rechte und lässt nur das Kopieren zu', async () => {
    const menu = await host.menu.labels()
    // Feinschliff 15: Wörter je System, die Diagnose hat ein eigenes Menü (app-rahmen/53).
    expect(menu).toEqual(
      process.platform === 'darwin'
        ? ['Minimap', 'Datei', 'Bearbeiten', 'Darstellung', 'Gehe zu', 'Diagnose', 'Fenster', 'Hilfe']
        : ['Datei', 'Bearbeiten', 'Ansicht', 'Gehe zu', 'Diagnose', 'Fenster', 'Hilfe']
    )

    const preferences = await host.window.webPreferences()
    expect(preferences).toEqual({ sandbox: true, contextIsolation: true, nodeIntegration: false })

    expect(await inPage(() => Notification.requestPermission())).toBe('denied')

    const before = await host.clipboard.read()
    try {
      // Die Seite hat kein Recht auf die Zwischenablage (Kopieren geht über den Vertrag).
      await inPage(() => {
        const button = document.createElement('button')
        button.id = 'probe-kopieren'
        button.textContent = 'Probe kopieren'
        button.onclick = () =>
          /** @type {*} */ (navigator).clipboard.writeText('Probe Zwischenablage').then(
            () => {
              button.dataset.result = 'ok'
            },
            (error) => {
              button.dataset.result = String(error)
            }
          )
        document.body.append(button)
      })
      await find('#probe-kopieren').click()
      await waitUntil(async () => (await find('#probe-kopieren').getAttribute('data-result')) !== null)
      expect(await find('#probe-kopieren').getAttribute('data-result')).not.toBe('ok')
      expect(await host.clipboard.read()).toBe(before)
    } finally {
      await inPage(() => document.getElementById('probe-kopieren')?.remove())
      await host.clipboard.write(before)
    }
  })

  test('schaltet ohne Neustart auf Englisch und zurück', async () => {
    /** Wählt im Menü „Ansicht → Sprache“ den Eintrag mit diesem Namen. */
    const chooseLanguage = (label) => host.menu.chooseRadio(label)
    const menuLabels = () => host.menu.labels()

    const projectWindow = await openProject()
    // run.mjs nagelt Deutsch fest; das Umschalten im Menü soll hier wirken.
    await host.language.unset()
    try {
      await chooseLanguage('English')
      const own = ['File', 'Edit', 'View', 'Go', 'Diagnostics', 'Window', 'Help']
      expect(await menuLabels()).toEqual(process.platform === 'darwin' ? ['Minimap', ...own] : own)
      // Das offene Fenster folgt ohne Neuladen.
      await switchTo(projectWindow)
      await waitUntil(async () => (await inPage(() => document.documentElement.lang)) === 'en')
      await expect(find('[aria-label="Sessions by status"]')).toBeVisible()
      // Ein neues Fenster öffnet gleich auf Englisch.
      const known = windows()
      await host.menu.click(['File', 'Home'])
      await switchToNewWindow(known, 'h1=Home')
      // Schon beim Laden, nicht erst über die Nachfrage danach: kein Aufblitzen.
      expect(await inPage(() => window.minimap.language)).toBe('en')

      await chooseLanguage('Deutsch')
      await expect(find('h1=Startseite')).toBeVisible()
      expect((await menuLabels()).at(-1)).toBe('Hilfe')
    } finally {
      await chooseLanguage('Deutsch').catch(() => undefined)
      await host.language.set('de')
    }
  })
})
