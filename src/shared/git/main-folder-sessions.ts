/**
 * Die Sessions, die eine Aktion der Git-Leiste vor dem Ändern des
 * Arbeitsordners nennt (I4): „2 Sessions arbeiten in diesem Ordner“. Gezählt
 * wird jede Session, die im Hauptordner läuft (nicht in einem Worktree, nicht
 * beendet, mit bekanntem Ort), auch eine freie: Sie kann jederzeit
 * weiterschreiben. Reine
 * Funktion; der Hauptprozess liest die Sessions frisch.
 */
import type { SessionId } from '../brands'
import type { Session, SessionStatus } from '../session'

/** Eine Session in der Rückfrage: Die Oberfläche nennt sie mit ihrem Namen. */
export interface FolderSession {
  id: SessionId
  title: string | null
  status: SessionStatus | null
}

/** Die laufenden Sessions im Hauptordner, in der Reihenfolge der Liste. */
export function sessionsInMainFolder(
  sessions: readonly Pick<Session, 'id' | 'worktree' | 'location' | 'status' | 'title'>[]
): FolderSession[] {
  return sessions
    .filter((session) => session.worktree === undefined)
    .filter(({ location, status }) => location !== undefined && location !== 'nowhere' && status !== 'ended')
    .map(({ id, title, status }) => ({ id, title: title ?? null, status: status ?? null }))
}
