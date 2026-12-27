// Ausgangslage für Job 05 „Agenten Kontext geben“ (job.md): Nordlicht und dazu die beendete Session
// „Startseite entwerfen“ als Session im Hintergrund, je Journey mit eigener attachId. Das nachgebaute
// `claude attach` (tests/e2e/fixtures/terminal-fixture.cjs) schreibt jede Eingabe in `eingabe-<attachId>`.
import { sessionTitles } from '../../fixtures/fixtures.mjs'
import { test } from '../../support/harness.mjs'
import { attachStarted, restoreAgents, runInBackground } from '../../support/start-state.mjs'

export { pasted, received } from '../../support/start-state.mjs'

/** Die beendete Session aus Nordlicht (`seedFixtures`). */
export const sessionTitle = sessionTitles.finished

/** Hängt die Hooks des Jobs an den umgebenden `describe`: `agents.json` der Vorlage nach jeder Journey zurück. */
export function useStartState() {
  test.afterEach(() => restoreAgents())
  return { runInBackground, attachStarted }
}
