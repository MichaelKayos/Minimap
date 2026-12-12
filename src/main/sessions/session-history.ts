/**
 * Der Verlauf einer Session für die Leseansicht, nur aus der Umgebung des
 * Fensters (A17), wie beim Umbenennen und Fortsetzen.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { HistoryEntry } from '../../shared/session'
import { Failed } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'

interface HistoryDependencies {
  /** Der Arbeitsordner, wenn die Session ein Transkript hat und zur Umgebung gehört. */
  cwdInEnvironment(environmentPath: AbsolutePath, sessionId: SessionId): Promise<AbsolutePath | undefined>
  historyOf(sessionId: SessionId, authorize: () => Promise<void>): Promise<HistoryEntry[]>
}

export async function historyInEnvironment(
  deps: HistoryDependencies,
  environmentPath: AbsolutePath,
  sessionId: SessionId
): Promise<HistoryEntry[]> {
  return deps.historyOf(sessionId, async () => {
    if (!(await deps.cwdInEnvironment(environmentPath, sessionId))) {
      throw new Failed('gone', messages().failures.resume.noHistory)
    }
  })
}
