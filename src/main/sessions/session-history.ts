/**
 * Der Verlauf einer Session für die Leseansicht, nur aus der Umgebung des
 * Fensters (A17), wie beim Umbenennen und Fortsetzen.
 */
import type { HistoryEntry } from '../../shared/session'
import { Failed } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'

interface HistoryDependencies {
  /** Der Arbeitsordner, wenn die Session ein Transkript hat und zur Umgebung gehört. */
  cwdInEnvironment(environmentPath: string, sessionId: string): Promise<string | undefined>
  historyOf(sessionId: string): Promise<HistoryEntry[]>
}

export async function historyInEnvironment(
  deps: HistoryDependencies,
  environmentPath: string,
  sessionId: string
): Promise<HistoryEntry[]> {
  if (!(await deps.cwdInEnvironment(environmentPath, sessionId))) {
    throw new Failed('gone', messages().failures.resume.noHistory)
  }
  return deps.historyOf(sessionId)
}
