import { appendFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionTitles } from '../fixtures/fixtures.mjs'
import { expect, find, inPage, innerText, pause, test, waitUntil } from '../support/harness.mjs'
import { project } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test.describe('Subagents', () => {
    const root = process.env.MINIMAP_E2E_ROOT
    const agentsFile = join(root, 'agents.json')
    const sessionId = '00000000-0000-4000-8000-000000000003'
    const projectFolder = join(root, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'))
    const folder = join(projectFolder, sessionId, 'subagents')
    const transcript = join(projectFolder, `${sessionId}.jsonl`)
    const hostile = '<img src=x onerror="document.title=1">'
    const tile = () => find(`//article[.//h2[normalize-space(.)="${sessionTitles.finished}"]]`)
    const tileList = () => find('.subagents', tile())
    const fullscreenRow = () => find('.subagents.row')
    const header = () => find('header.bar')
    let agents
    let original

    const writeMeta = (id, meta) => writeFile(join(folder, `agent-${id}.meta.json`), JSON.stringify(meta))

    const waitForText = (element, text) => expect(element()).toContainText(text, innerText)

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
      original = await readFile(transcript, 'utf8')
    })

    test.afterAll(async () => {
      await writeFile(agentsFile, agents)
      await writeFile(transcript, original)
      await rm(join(projectFolder, sessionId), { recursive: true, force: true })
    })

    test('zeigt Name und Status in Kachel und Vollbild, live', async () => {
      // Beendete Sessions haben keine Kachel: Die Session läuft im Hintergrund.
      const running = {
        sessionId,
        id: 'demo0031',
        kind: 'background',
        status: 'busy',
        cwd: project,
        startedAt: Date.now()
      }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await openProject()
      // Ohne Subagents zeigt die Kachel keine Liste, auch kein „keine Subagents“ (sessions/40).
      await expect(tile()).toBeVisible()
      await expect(tileList()).not.toBeAttached()

      await mkdir(folder, { recursive: true })
      await writeMeta('a1', { agentType: 'Explore', description: 'Dateien suchen' })
      await writeMeta('a2', { agentType: 'general-purpose', name: hostile, finished: true })
      // Ohne „finished“ gilt der Subagent als laufend, solange das Transkript kein Ende nennt.
      await waitForText(tileList, 'läuft')
      // Die Kachel fasst sie in einer Zeile zusammen; Namen und Status stehen im Tooltip.
      await expect(tileList()).toHaveText('2 Subagents · 1 läuft', innerText)
      expect((await tileList().getAttribute('title')).split('\n')).toEqual([
        'Explore · Dateien suchen · läuft',
        `${hostile} · fertig`
      ])
      await expect(find('img', tile())).not.toBeAttached()

      // Gegenprobe: Das Eltern-Transkript nennt das Ende, meta.json nicht.
      await appendFile(
        transcript,
        `${JSON.stringify({
          type: 'queue-operation',
          operation: 'enqueue',
          timestamp: new Date().toISOString(),
          content:
            '<task-notification>\n<task-id>a1</task-id>\n<status>killed</status>\n' +
            '<summary>x</summary>\n</task-notification>'
        })}\n`
      )
      // Wie `getText()`: fehlt das Element, wirft es und die Bedingung gilt als nicht erfüllt (kurzes Timeout statt Warten).
      await waitUntil(async () => !(await tileList().innerText({ timeout: 1000 })).includes('läuft'))
    })

    test('verändert mit vielen Subagents weder Terminal noch seine Größe', async () => {
      await rm(folder, { recursive: true, force: true })
      await mkdir(folder, { recursive: true })
      await writeFile(transcript, original)
      const agent = {
        sessionId,
        id: 'demo0032',
        kind: 'background',
        status: 'busy',
        cwd: project,
        startedAt: Date.now()
      }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), agent]))
      await openProject()
      await expect(find('.live .xterm-screen', tile())).toBeAttached()
      await expect(tileList()).not.toBeAttached()

      /** Das Terminal der Kachel: seine Größe und ob es noch dasselbe Element ist. */
      const terminalState = () =>
        inPage(() => {
          const host = document.querySelector('.pane .host')
          const screen = host.querySelector('.xterm-screen')
          const same = !!screen.minimapSeen
          screen.minimapSeen = true
          return {
            host: [host.offsetWidth, host.offsetHeight],
            screen: [screen.offsetWidth, screen.offsetHeight],
            same
          }
        })
      const liveHeight = () => inPage(() => document.querySelector('article.has-live .live').offsetHeight)
      await pause(500)
      const before = await terminalState()
      const roomBefore = await liveHeight()

      await Promise.all(
        Array.from({ length: 30 }, (_, n) =>
          writeMeta(`b${n}`, {
            agentType: 'general-purpose',
            description: `Aufgabe ${n} ${'lang '.repeat(40)}`,
            ...(n === 29 ? {} : { finished: true })
          })
        )
      )
      await waitForText(tileList, '30 Subagents · 1 läuft')
      // Die laufenden stehen im Tooltip oben.
      expect((await tileList().getAttribute('title')).split('\n')[0]).toMatch(
        /^general-purpose · Aufgabe 29 .* · läuft$/
      )
      expect(await terminalState()).toEqual({ ...before, same: true })
      // Die Liste ist begrenzt, dem Terminal bleibt Platz.
      expect(roomBefore - (await liveHeight())).toBeLessThanOrEqual(48)
      expect(await liveHeight()).toBeGreaterThan(80)
      const overflow = await inPage(() => {
        const card = document.querySelector('article.has-live')
        // Die Fußzeile mit Herkunft und Subagents. Ohne bekannte Herkunft fehlt `.location`.
        const footer = card.querySelector('.tile-meta').getBoundingClientRect()
        return footer.bottom - card.getBoundingClientRect().bottom
      })
      expect(overflow).toBeLessThanOrEqual(0)

      await find('.live', tile()).click()
      // Keine eigene Zeile (L4, U5): Die Subagents stehen in der Kopfzeile, Namen im Tooltip.
      await waitForText(header, '30 Subagents')
      await expect(fullscreenRow()).not.toBeAttached()
      const listed = await find('.subagent-count', header()).getAttribute('title')
      expect(listed.split('\n')).toHaveLength(30)
      expect(listed.split('\n')[0]).toMatch(/^general-purpose · Aufgabe 29 .* · läuft$/)
      expect(await terminalState()).toEqual({ ...before, same: true })
      const layout = await inPage(() => {
        const box = (selector) => document.querySelector(selector).getBoundingClientRect()
        const pane = box('.pane:not(.preview)')
        const host = box('.pane:not(.preview) .host')
        const frame = document.querySelector('.fullscreen:not(.hidden) .terminal-frame')
        // Zwischen Kopfzeile und Rahmen liegt nur dessen eigener Rand, keine Zeile.
        const gap = frame.getBoundingClientRect().top - box('.fullscreen:not(.hidden) header.bar').bottom
        return {
          underHeader: gap - parseFloat(getComputedStyle(frame).marginTop),
          terminalFits: host.bottom <= pane.bottom
        }
      })
      expect(layout).toEqual({ underHeader: 0, terminalFits: true })

      await rm(folder, { recursive: true, force: true })
      await expect(header()).not.toContainText('Subagent', innerText)
      await expect(find('.fullscreen:not(.hidden) .subagents')).not.toBeAttached()
      expect(await terminalState()).toEqual({ ...before, same: true })
    })
  })
})
