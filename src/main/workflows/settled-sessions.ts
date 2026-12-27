/**
 * Welche Sessions die Läufe einer Umgebung selbst gestartet und abgeschlossen haben (workflows/74), belegt aus dem
 * Laufjournal: Die Frage eines Promptschritts nennt seine Session. Ruht eine solche seitdem, belegt sie ihren Ordner für
 * einen späteren Lauf nicht mehr (`terminalOccupancy`); beendet wird sie nie.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { readDecisionId } from '../../shared/workflows/decision'
import { readFactsMarker } from '../../shared/workflows/facts'
import type { WorkflowCheckpoint } from '../../shared/workflows/journal'
import type { WorkflowProfile } from '../ports/workflow-profile'
import { createWorkflowRuns } from './runs'

/** Ein beendeter Lauf fragt nichts mehr, auch wenn sein letzter Stand die Frage noch nennt. */
const ENDED: readonly string[] = ['completed', 'stopped', 'cancelled']

/** Die Session eines Schritts aus seiner Frage im Journal. */
export function questionSession(questionId: string): SessionId | undefined {
  return (readFactsMarker(questionId) ?? readDecisionId(questionId))?.sessionId
}

/** Die Sessions, auf deren Schritt der Lauf an diesem Prüfpunkt noch wartet. */
function asked({ state }: WorkflowCheckpoint): SessionId[] {
  if (ENDED.includes(state.status)) return []
  return state.pending.flatMap(({ questionId }) => {
    const session = questionId ? questionSession(questionId) : undefined
    return session ? [session] : []
  })
}

/** Je Session der Zeitpunkt, zu dem ihr Schritt abgeschlossen war; ein unlesbares Journal belegt nichts. */
export function settledSessions(data: WorkflowProfile, environment: AbsolutePath): ReadonlyMap<SessionId, number> {
  const settled = new Map<SessionId, number>()
  const journal = createWorkflowRuns(data, environment).list()
  if ('reason' in journal) return settled
  const open = new Set<SessionId>()
  for (const { checkpoints } of journal.runs) {
    let before: SessionId[] = []
    for (const point of checkpoints) {
      const now = asked(point)
      for (const id of before) if (!now.includes(id)) settled.set(id, Math.max(point.at, settled.get(id) ?? 0))
      before = now
    }
    for (const id of before) open.add(id)
  }
  for (const id of open) settled.delete(id)
  return settled
}
