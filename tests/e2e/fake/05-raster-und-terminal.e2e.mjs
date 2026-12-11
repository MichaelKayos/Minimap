import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName, sessionTitles } from '../fixtures/fixtures.mjs'
import {
  Key,
  exists,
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
import {
  project,
  backToGrid,
  sidebarTab,
  treeRow,
  rectsOfSession,
  liveText,
  expectLive,
  timesAnnounced,
  isWindows,
  isMac,
  withDialogs,
  capture
} from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test('zeigt den Git-Branch in der Statusleiste und folgt einem Wechsel', async () => {
    const gitDir = join(project, '.git')
    const branch = () => find('.statusbar .branch')
    await openProject()
    await expect(branch()).not.toBeAttached()
    try {
      await mkdir(gitDir)
      await writeFile(join(gitDir, 'HEAD'), 'ref: refs/heads/codex/anzeige\n')
      await expect(branch()).toHaveText('codex/anzeige', innerText)
      await expect(branch()).toHaveAttribute('title', 'Branch: codex/anzeige')

      await writeFile(join(gitDir, 'HEAD'), 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678\n')
      await expect(branch()).toHaveText('a1b2c3d', innerText)
    } finally {
      await rm(gitDir, { recursive: true, force: true })
    }
    await expect(branch()).not.toBeAttached()
  })

  test('zeigt den Start in einem Rahmen und lässt Claude Code dort nach dem Vertrauen fragen', async () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const question = () => find('.start-terminal')
    /** Was das Terminal zeigt, als Text. */
    const shown = () => inPage(() => document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')
    try {
      await openProject()
      await find('button*=Neue Session').click()
      // Der Rahmen steht sofort und sieht aus wie eine Session.
      await expect(find('.fullscreen:not(.hidden) .bar .status-word')).toHaveText('startet', innerText)
      await expectLive('Session wird gestartet …')
      await expect(find('.start-steps li.done')).toContainText('Startordner geprüft', innerText)
      const before = await rectsOfSession()
      await capture('start-schritte')
      // Im Raster steht die neue Session als Kachel, ohne Meldung in der Ecke.
      await backToGrid()
      await expect(find('.starting-tile .status-word')).toHaveText('startet', innerText)
      await expect(find('.starting-tile .step')).toHaveText('Session wird gestartet …', innerText)
      await expect(find('.operation-stack')).not.toBeAttached()

      // Ohne Bestätigung geht es gleich ins Terminal, auch vom Raster aus, im selben Rahmen.
      await expect(question()).toBeVisible()
      await waitUntil(async () => (await shown()).includes('Vertraust du diesem Ordner?'))
      expect(await rectsOfSession()).toEqual(before)
      await expect(find('button=Befehl kopieren')).not.toBeAttached()

      // Ablehnen: keine Session, die Meldung steht am Schritt, die Bestätigung wieder zur Wahl.
      await keys('n')
      await expect(find('.start-steps li.failed')).toContainText('Session konnte nicht gestartet werden', innerText)
      await expect(find('.start-steps .failure .reason')).toContainText('ohne neue Session aufgehört', innerText)
      // Der Fehler steht genau einmal im Live-Bereich, mit seinem Schritt (T17).
      await waitUntil(async () => (await liveText()).includes('ohne neue Session aufgehört'))
      expect(await liveText()).toMatch(/^Session konnte nicht gestartet werden: /)
      expect(await timesAnnounced('ohne neue Session aufgehört')).toBe(1)
      await expect(question()).not.toBeAttached()
      await expect(find('button=Erneut versuchen', find('.start-steps'))).toBeVisible()
      expect(await rectsOfSession()).toEqual(before)
      await capture('start-gescheitert')

      await find('button=In Minimap bestätigen').click()
      await waitUntil(async () => (await shown()).includes('Vertraust du diesem Ordner?'))
      await keys('j')
      // Die neue Session öffnet sich im selben Rahmen mit ihrem Terminal.
      await expect(question()).not.toBeAttached()
      await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
      await waitUntil(async () => (await readFile(agentsFile, 'utf8')).includes('vertraut1'))
      expect(await rectsOfSession()).toEqual(before)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('behält die Größe des Terminals beim Umzug zwischen Kachel und Vollbild', async () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = {
      sessionId: '00000000-0000-4000-8000-000000000003',
      id: 'umzug',
      kind: 'background',
      status: 'idle',
      cwd: project,
      startedAt: Date.now()
    }
    /** Spalten und Zeilen des Terminals an dieser Stelle. */
    const sizeAt = (selector) =>
      inPage((where) => {
        const terminal = document.querySelector(where)?.minimapTerminal
        return terminal && { cols: terminal.cols, rows: terminal.rows }
      }, selector)
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await openProject()
      const fixture = join(e2eRoot, `eingabe-${running.id}`)
      await waitUntil(() =>
        readFile(fixture).then(
          () => true,
          () => false
        )
      )
      await waitUntil(async () => !!(await sizeAt('article.has-live .host')))
      const inTile = await sizeAt('article.has-live .host')
      await find('article.has-live button.open-session').click()
      await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
      expect(await sizeAt('.terminal-frame .host')).toEqual(inTile)
      await backToGrid()
      await waitUntil(async () => !!(await sizeAt('article.has-live .host')))
      expect(await sizeAt('article.has-live .host')).toEqual(inTile)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('zeigt nach Platzhaltern und synchronisierter Ausgabe das Bild und zeichnet nach einer Größenänderung neu (Feinschliff 21)', async () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    // `echt` in terminal-fixture.cjs: Platzhalter, dann jedes Bild in ESC[?2026h … ESC[?2026l.
    const running = {
      sessionId: '00000000-0000-4000-8000-000000002121',
      id: 'echt21',
      kind: 'background',
      status: 'idle',
      cwd: project,
      startedAt: Date.now()
    }
    /** Was das Terminal im Vollbild zeigt, und seine Größe. */
    const screen = () =>
      inPage(() => {
        const terminal = document.querySelector('.terminal-frame .host')?.minimapTerminal
        if (!terminal) return undefined
        const buffer = terminal.buffer.active
        const lines = []
        for (let row = 0; row < buffer.length; row += 1) lines.push(buffer.getLine(row)?.translateToString(true) ?? '')
        return { text: lines.join('\n'), size: `${terminal.cols}x${terminal.rows}` }
      })
    const drawnAtSize = async () => {
      const shown = await screen()
      return !!shown && shown.text.includes(`Größe ${shown.size}`)
    }
    const windowSize = async () => {
      const size = await host.window.size({ containing: 'Nordlicht' })
      if (!size) throw new Error('Das Fenster Nordlicht hat keine Größe.')
      return size
    }
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await openProject()
      // Die Kachel dieser Session: Ihr Terminal zeigt schon ein Bild der Vorlage. Eine Kachel
      // aus dem Fall davor kann noch kurz stehen, bis die Liste der Sessions neu kommt.
      const tile = await waitUntil(
        () =>
          inPage(() =>
            [...document.querySelectorAll('article.has-live')].findIndex((article) => {
              const buffer = article.querySelector('.host')?.minimapTerminal?.buffer.active
              if (!buffer) return false
              for (let row = 0; row < buffer.length; row += 1)
                if (buffer.getLine(row)?.translateToString(true).includes('Größe ')) return true
              return false
            })
          ).then((index) => (index >= 0 ? index + 1 : false)),
        { timeout: 20_000, timeoutMsg: 'Keine Kachel zeigt das Bild der Vorlage.' }
      )
      await find('button.open-session', findAll('article.has-live').nth(tile - 1)).click()
      await waitUntil(drawnAtSize, { timeout: 20_000 }).catch(async () => {
        const tiles = await inPage(() =>
          [...document.querySelectorAll('article.has-live')].map((tile) => tile.querySelector('h2')?.textContent.trim())
        )
        throw new Error(
          `Das Bild nach den Platzhaltern fehlt. Terminal: ${JSON.stringify(await screen())}; Kacheln: ${JSON.stringify(tiles)}`
        )
      })
      const first = await screen()
      // Die Platzhalter stehen nicht mehr im Terminal, und die Fläche davor ist weg.
      expect(first.text).not.toContain('Starting background service')
      expect(first.text).not.toContain('Attaching')
      await expect(find('.terminal-frame .surface')).not.toBeAttached()

      const [width, height] = await windowSize()
      await host.window.resize({ containing: 'Nordlicht' }, width - 240, height - 120)
      try {
        await waitUntil(async () => (await screen()).size !== first.size, {
          timeoutMsg: 'Das Terminal ändert seine Größe nicht.'
        })
        await waitUntil(drawnAtSize, { timeoutMsg: 'Nach der Größenänderung zeichnet attach nicht neu.' })
      } finally {
        await host.window.resize({ containing: 'Nordlicht' }, width, height)
      }
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  // Feinschliff 10: Was über dem Terminal liegt, in Pixeln, bei 1200 × 800.
  test('misst die Leisten über dem Terminal im Vollbild', async () => {
    const agentsFile = join(e2eRoot, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = {
      sessionId: '00000000-0000-4000-8000-000000000003',
      id: 'leisten10',
      kind: 'background',
      status: 'idle',
      cwd: project,
      startedAt: Date.now()
    }
    const shots = process.env.MINIMAP_E2E_SHOTS10
    const shoot = async (name) => {
      if (!shots) return
      await mkdir(shots, { recursive: true })
      await host.viewport.set(1200, 800)
      try {
        await pause(300)
        await screenshot(join(shots, `${name}.png`))
      } finally {
        await host.viewport.clear()
      }
    }
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await openProject()
      // Die Kachel dieser Session, am Namen erkannt. Eine Kachel aus dem Fall davor kann noch
      // kurz stehen, bis die Liste der Sessions neu kommt; sie zu öffnen scheitert.
      const tile = find(`//article[contains(@class,"has-live")][.//h2[normalize-space(.)="${sessionTitles.finished}"]]`)
      await expect(find('.live .xterm-screen', tile)).toBeAttached()
      await shoot('raster')
      await find('button.open-session', tile).click()
      await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
      await host.viewport.set(1200, 800)
      await pause(300)
      const above = await inPage(() => {
        const top = (selector) => document.querySelector(selector)?.getBoundingClientRect().top
        const window = 0
        return {
          frame: Math.round(top('.fullscreen:not(.hidden) .terminal-frame') - window),
          terminal: Math.round(top('.pane:not(.preview) .host') - window)
        }
      })
      await host.viewport.clear()
      console.log(`MESSUNG10 ${JSON.stringify(above)}`)
      // Die Angaben unter dem Namen beginnen nie mit „·“, auch ohne Statuswort.
      const lead = await inPage(() => {
        const shown = [...document.querySelectorAll('.fullscreen:not(.hidden) header.bar .facts > *')].find(
          (element) => getComputedStyle(element).display !== 'none'
        )
        const before = shown && getComputedStyle(shown, '::before').content
        return shown?.classList.contains('status-word') ? 'status' : before
      })
      expect(['status', 'none']).toContain(lead)
      await shoot('vollbild')
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  // Feinschliff 10 (L3, U17): eine Session ohne Titel und ohne erste Frage, nur mit einer Antwort.
  test('nennt eine unbenannte Session überall gleich', async () => {
    const root = e2eRoot
    const agentsFile = join(root, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const sessionId = '00000000-0000-4000-8000-000000000010'
    const transcripts = join(root, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'))
    const transcript = join(transcripts, `${sessionId}.jsonl`)
    const name = 'Unbenannte Session: Ich habe die Tests angesehen und …'
    await writeFile(
      transcript,
      `${JSON.stringify({
        sessionId,
        cwd: project,
        timestamp: new Date().toISOString(),
        type: 'assistant',
        message: {
          role: 'assistant',
          model: 'claude-sonnet-5-5',
          content: [{ type: 'text', text: 'Ich habe die Tests angesehen und zwei Fehler gefunden.' }]
        }
      })}\n`
    )
    try {
      // Ohne Prompt listet das SDK das Transcript nicht: Die Session kommt nur
      // über ihren Hintergrund-Eintrag, wie eine eben gestartete.
      await writeFile(
        agentsFile,
        JSON.stringify([
          ...JSON.parse(agents),
          { sessionId, id: 'namenlos10', kind: 'background', status: 'idle', cwd: project, startedAt: Date.now() }
        ])
      )
      await openProject()
      const tile = find(`//article[.//h2[normalize-space(.)="${name}"]]`)
      await expect(tile).toBeVisible()
      await find('button.open-session', tile).click()
      await expect(find('header.bar h1')).toHaveText(name, innerText)
      // Der Session-Baum der Seitenleiste nennt sie genauso, als die offene Session.
      await sidebarTab('sessions').click()
      await expect(treeRow(name)).toBeVisible()
      await expect(treeRow(name)).toHaveAttribute('aria-current', 'true')
      await sidebarTab('explorer').click()
      await find('.fullscreen:not(.hidden) button.split-session').click()
      await expect(find(`.card*=${name.slice(0, 20)}`)).toBeVisible()
      // Die offene Karte nennt dazu den Grund, warum sie gesperrt ist.
      const cardTitles = []
      for (const item of await findAll('.card').all()) cardTitles.push(await item.getAttribute('title'))
      expect(cardTitles.some((title) => title.startsWith(name))).toBe(true)
      await keys(Key.Escape)
      await backToGrid()
    } finally {
      await writeFile(agentsFile, agents)
      await rm(transcript, { force: true })
      // Die Kachel geht, sonst zählen die Fälle danach eine zu viel.
      await waitUntil(async () => !(await exists(find(`//h2[normalize-space(.)="${name}"]`))), {
        timeoutMsg: 'Die unbenannte Session blieb im Raster.'
      })
    }
  })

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
