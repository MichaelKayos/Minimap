import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionTitles } from '../fixtures/fixtures.mjs'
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
})
