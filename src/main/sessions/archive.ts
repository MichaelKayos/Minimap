/**
 * „Archivieren“ im Session-Baum (sessions/42): über das Agent SDK, wie die
 * Desktop-App. Danach steht die Session nur noch im Archiv; die Marke im
 * Projektordner meldet der Wächter der Transkripte, die Liste folgt von selbst.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { failureOf, Failed } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'
import { sessionByAnyId, type ArchiveSessionResult, type Session } from '../../shared/session'

export interface ArchiveDependencies {
  /** Die Sessions der Umgebung. */
  sessionsOf(environmentPath: AbsolutePath): Promise<Pick<Session, 'id' | 'cwd' | 'replaces'>[]>
  /** `archiveSession` aus dem Agent SDK. `dir`: der Arbeitsordner der Session. */
  archive(sessionId: SessionId, dir: string): Promise<void>
  schedulePush(): void
}

/** `requestedId` darf eine frühere ID sein. Ein Fehler ist ein normales Ergebnis. */
export async function archiveSession(
  deps: ArchiveDependencies,
  environmentPath: AbsolutePath,
  requestedId: SessionId
): Promise<ArchiveSessionResult> {
  try {
    const session = sessionByAnyId(await deps.sessionsOf(environmentPath), requestedId)
    if (!session) throw new Failed('gone', messages().failures.rename.sessionGone)
    await deps.archive(session.id, session.cwd)
    deps.schedulePush()
    return { ok: true }
  } catch (error) {
    return { ok: false, failure: failureOf(error) }
  }
}
