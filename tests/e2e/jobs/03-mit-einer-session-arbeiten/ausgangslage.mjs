// Ausgangslage für Job 03 „Mit einer Session arbeiten“ (job.md): Nordlicht und dazu Sessions im
// Hintergrund, je Journey mit eigener attachId. Das nachgebaute `claude attach`
// (tests/e2e/fixtures/terminal-fixture.cjs) schreibt jede Eingabe in `eingabe-<attachId>`; der Anfang
// der attachId wählt sein Verhalten (`scheitert…`, `kaputt…`, `echt…`, `maus…`, sonst ein Prompt).
// Wie in Job 05 (`jobs/05-agenten-kontext-geben/ausgangslage.mjs`), dazu Zwischenablage und Ansicht.
import { sessionTitles } from '../../fixtures/fixtures.mjs'
import { byRole, find, findAll, inPage, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { holdClipboard } from '../../support/clipboard.mjs'
import { attachStarted, finishedSessionId, restoreAgents, runInBackground } from '../../support/start-state.mjs'

export { attachRunning, forgetReceived, pasted, received } from '../../support/start-state.mjs'

/** Die beendete Session aus Nordlicht (`seedFixtures`); sie läuft je Journey im Hintergrund. */
export const sessionTitle = sessionTitles.finished
export const sessionId = finishedSessionId

/** Die Kachel einer Session im Raster, am Knopf mit ihrem Namen erkannt. */
export const tileOf = (title) => findAll('article').filter({ has: openTile(title) })
/** Der Knopf, der die Kachel öffnet. */
export const openTile = (title) => byRole('button', `Session öffnen: ${title}`)
// ohne Namen: Das Feld der Session im Vollbild hat keinen zugänglichen Namen, nur ihr Terminal.
export const sessionPane = () => find('.pane:not(.preview)')
export const terminalInput = () => byRole('textbox', 'Terminal input', sessionPane())
/** Die Schritte des Aufbaus über dem Terminal, bis das erste Bild steht. */
export const startSteps = () => byRole('list', 'Aufbau der Session')

/**
 * Spalten und Zeilen des Terminals im Vollbild (`title` fehlt) oder in der Kachel der Session `title`.
 * @returns {Promise<{ cols: number, rows: number } | null>}
 */
export const terminalSize = (title) =>
  inPage((title) => {
    const root = title
      ? [...document.querySelectorAll('article')].find((tile) =>
          tile.querySelector(`[aria-label="Session öffnen: ${title}"]`)
        )
      : // ohne Namen: Der Rahmen des Vollbild-Terminals hat keinen Namen.
        document.querySelector('.fullscreen:not(.hidden) .terminal-frame')
    // ohne Namen: Der Puffer von xterm hängt an einem Element ohne Namen.
    const terminal = root?.querySelector('.host')?.minimapTerminal
    return terminal ? { cols: terminal.cols, rows: terminal.rows } : null
  }, title ?? null)

/** Der Puffer des Terminals im Vollbild (`title` fehlt) oder in der Kachel der Session `title`, als Text. */
export const terminalText = (title) =>
  inPage((title) => {
    const root = title
      ? [...document.querySelectorAll('article')].find((tile) =>
          tile.querySelector(`[aria-label="Session öffnen: ${title}"]`)
        )
      : // ohne Namen: Der Rahmen des Vollbild-Terminals hat keinen Namen.
        document.querySelector('.fullscreen:not(.hidden) .terminal-frame')
    // ohne Namen: Der Puffer von xterm hängt an einem Element ohne Namen.
    const buffer = root?.querySelector('.host')?.minimapTerminal?.buffer.active
    if (!buffer) return ''
    const lines = []
    for (let row = 0; row < buffer.length; row += 1) lines.push(buffer.getLine(row)?.translateToString(true) ?? '')
    return lines.join('\n')
  }, title ?? null)

/**
 * Hängt die Hooks des Jobs an den umgebenden `describe`: `agents.json` der Vorlage nach jeder Journey
 * zurück, dazu auf Wunsch die Zwischenablage (`holdClipboard`); die Ansicht (`host.viewport`) immer.
 */
export function useStartState({ clipboard = false } = {}) {
  if (clipboard) test.beforeEach(() => holdClipboard())
  test.afterEach(async () => {
    await restoreAgents()
    await host.viewport.clear()
  })
  return { runInBackground, attachStarted }
}
