import type { AbsolutePath } from '../../shared/brands'
import { finishedDecision, type AutopilotDecisionRuns } from '../ports/autopilot-decisions'

/**
 * Die Sessions mit offener Entscheidungsanmeldung der Umgebung (Q94): Ihr Lauf ist nicht beendet, die Session
 * wartet oder ist angehalten, bis der Nutzer antwortet. Für Warteschlange und Wächter des Autopiloten.
 */
export async function decidingSessions(
  runs: Pick<AutopilotDecisionRuns, 'list'>,
  root: AbsolutePath
): Promise<readonly string[]> {
  return (await runs.list(root)).filter((run) => !finishedDecision(run)).map((run) => run.sessionId)
}
