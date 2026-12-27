// Ausgangslage für Job 15 „Tastenkürzel nachschlagen“ (job.md): Nordlicht und dazu, je Journey auf Wunsch,
// eine Session im Hintergrund am nachgebauten `claude attach` (tests/e2e/fixtures/terminal-fixture.cjs,
// schreibt jede Eingabe in `eingabe-<attachId>`). `afterEach` schreibt `agents.json` aus der Quelle zurück.
import { sessionTitles } from '../../fixtures/fixtures.mjs'
import { byRole, page, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { attachStarted, restoreAgents, runInBackground } from '../../support/start-state.mjs'

export { received } from '../../support/start-state.mjs'

/** Die beendete Session aus Nordlicht (`seedFixtures`); eine Journey lässt sie im Hintergrund laufen. */
const sessionTitle = sessionTitles.finished
/** Der Knopf, der die Kachel der Session öffnet. */
export const openTile = () => byRole('button', `Session öffnen: ${sessionTitle}`)
export const terminalInput = () => byRole('textbox', 'Terminal input')

/** Der Dialog „Tastenkürzel“ und sein Filter. */
export const overview = () => byRole('dialog', 'Tastenkürzel')
export const filter = () => byRole('textbox', 'Kürzel suchen', overview())
/** Ein Bereich der Übersicht, an seiner Überschrift erkannt. */
export const area = (name) => byRole('region', name, overview())

/**
 * Cmd+/ bzw. F1 lösen den Eintrag „Hilfe → Tastenkürzel“ im Fenster dieser Seite aus; echte Tasten
 * erreichen das Menü von macOS im Test nicht.
 */
export const shortcutViaMenu = () => host.menu.clickIdOnPage('key-overview', page())

/** Hängt die Hooks des Jobs an den umgebenden `describe`. */
export function useStartState() {
  test.afterEach(() => restoreAgents())
  return { runInBackground, attachStarted }
}
