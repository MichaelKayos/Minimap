// Job 02 „Sehen, wo ich gebraucht werde“, Use Case 2 (job.md). Die Subagents legt die Journey als
// Dateien an, wie Claude Code sie schreibt (`<session>/subagents/agent-<id>.meta.json`); der
// Dateiwächter des Hauptprozesses meldet sie.
import { appendFile, mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionTitles } from '../../fixtures/fixtures.mjs'
import { byRole, expect, find, inPage, innerText, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, background, sessionId, subagentsOf, transcriptOf } from './ausgangslage.mjs'

const id = sessionId(3)
const folder = subagentsOf(id)
const writeMeta = (agent, meta) => writeFile(join(folder, `agent-${agent}.meta.json`), JSON.stringify(meta))
// ohne Namen: Die Fläche des Terminals in der Kachel hat keinen zugänglichen Namen.
const tileTerminal = () => find('article.has-live .xterm-screen')
const tile = () => byRole('button', `Session öffnen: ${sessionTitles.finished}`)
// ohne Namen: Die Zeile der Subagents in der Fußzeile der Kachel hat keinen zugänglichen Namen, nur ihren Text.
const tileLine = () => find('article.has-live .subagents')
// ohne Namen: Die Zahl in der Fußzeile des Vollbilds ist ein Text ohne Rolle.
const footerCount = () => find('.fullscreen:not(.hidden) .session-footer .subagent-count')

/** Das Terminal der Kachel: seine Größe und ob es noch dasselbe Element ist (beim ersten Aufruf markiert). */
const terminalState = () =>
  inPage(() => {
    // ohne Namen: Das Element des Terminals hat keinen Namen.
    const host = document.querySelector('.pane .host')
    // ohne Namen: Der Bildschirm von xterm hat keinen Namen.
    const screen = host.querySelector('.xterm-screen')
    const same = !!screen.minimapSeen
    screen.minimapSeen = true
    return { host: [host.offsetWidth, host.offsetHeight], screen: [screen.offsetWidth, screen.offsetHeight], same }
  })

/**
 * Spalten × Zeilen des Terminals der Session, in der Kachel wie im Vollbild: Es ist dasselbe Element,
 * die Kachel zeigt es verkleinert in Vollbildgröße (mit Kopf- und Fußzeile gerechnet, sessions/65).
 */
const terminalGrid = () =>
  inPage(() => {
    // ohne Namen: Der Puffer von xterm hängt an einem Element ohne Namen.
    const terminal = document.querySelector('.pane .host')?.minimapTerminal
    return terminal ? `${terminal.cols}×${terminal.rows}` : null
  })

nordlicht(({ openProject }) => {
  test.describe('Sehen, wo ich gebraucht werde › Subagents einer Session verfolgen', () => {
    const { run } = useStartState()

    test('Kachel und Fußzeile nennen die Subagents live, das Terminal bleibt, wie es war', async () => {
      let before
      await test.step('Umgebung öffnen: die Session läuft im Hintergrund, ihre Kachel zeigt das Terminal', async () => {
        // Beendete Sessions haben keine Kachel: Die Session läuft im Hintergrund.
        await run(background(id, 'subagent02', 'busy'))
        await openProject()
        await expect(tileTerminal()).toBeVisible()
      })

      await test.step('Die Session startet zwei Subagents: die Kachel zählt sie', async () => {
        before = await terminalState()
        await mkdir(folder, { recursive: true })
        await writeMeta('a1', { agentType: 'Explore', description: 'Dateien suchen' })
        await writeMeta('a2', { agentType: 'general-purpose', name: 'Prüfen', finished: true })
        await expect(tileLine()).toHaveText('2 Subagents · 1 läuft', innerText)
      })

      await test.step('Tooltip der Zeile: Name und Status je Subagent, der laufende zuerst', async () => {
        await expect(tileLine()).toHaveAttribute('title', 'Explore · Dateien suchen · läuft\nPrüfen · fertig')
      })

      await test.step('Das Transkript der Session meldet den laufenden als beendet', async () => {
        await appendFile(
          transcriptOf(id),
          `${JSON.stringify({
            type: 'queue-operation',
            operation: 'enqueue',
            timestamp: new Date().toISOString(),
            content:
              '<task-notification>\n<task-id>a1</task-id>\n<status>killed</status>\n' +
              '<summary>x</summary>\n</task-notification>'
          })}\n`
        )
        await expect(tileLine()).toHaveText('2 Subagents · fertig', innerText)
      })

      await test.step('Dreißig Subagents: Terminal, seine Größe und die Fußzeile der Kachel bleiben', async () => {
        await Promise.all(
          Array.from({ length: 30 }, (_, n) =>
            writeMeta(`b${n}`, {
              agentType: 'general-purpose',
              description: `Aufgabe ${n} ${'lang '.repeat(40)}`,
              ...(n === 29 ? {} : { finished: true })
            })
          )
        )
        await expect(tileLine()).toHaveText('32 Subagents · 1 läuft', innerText)
        expect(await terminalState()).toEqual({ ...before, same: true })
        // Die Fußzeile mit Herkunft und Subagents bleibt in der Kachel.
        const overflow = await inPage(() => {
          // ohne Namen: Gemessen wird in inPage am DOM, dort gibt es kein byRole.
          const card = document.querySelector('article.has-live')
          // ohne Namen: Gemessen wird in inPage am DOM, dort gibt es kein byRole.
          return card.querySelector('.tile-meta').getBoundingClientRect().bottom - card.getBoundingClientRect().bottom
        })
        expect(overflow).toBeLessThanOrEqual(0)
      })

      await test.step('Kachel öffnen: die Fußzeile nennt die Zahl, das Terminal behält Spalten und Zeilen', async () => {
        const inTile = await terminalGrid()
        expect(inTile).not.toBeNull()
        await tile().click()
        await expect(footerCount()).toHaveText('32 Subagents', innerText)
        await expect.poll(() => terminalGrid()).toBe(inTile)
      })

      await test.step('Im Vollbild steht keine eigene Zeile zwischen Kopfzeile und Terminal', async () => {
        const layout = await inPage(() => {
          const box = (selector) => document.querySelector(selector).getBoundingClientRect()
          // ohne Namen: Der Rahmen des Vollbild-Terminals hat keinen Namen.
          const frame = document.querySelector('.fullscreen:not(.hidden) .terminal-frame')
          const gap = frame.getBoundingClientRect().top - box('.fullscreen:not(.hidden) header.bar').bottom
          return {
            underHeader: gap - parseFloat(getComputedStyle(frame).marginTop),
            terminalFits: box('.pane:not(.preview) .host').bottom <= box('.pane:not(.preview)').bottom
          }
        })
        expect(layout).toEqual({ underHeader: 0, terminalFits: true })
      })

      await test.step('Die Subagents sind weg: die Fußzeile nennt keine mehr', async () => {
        await rm(folder, { recursive: true, force: true })
        await expect(footerCount()).not.toBeAttached()
      })
    })
  })
})
