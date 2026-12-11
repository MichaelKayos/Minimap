/**
 * Was einen Worktree beim Aufräumen und bei „Worktree entfernen …“ hält,
 * frisch gelesen (worktree-management/18, Spec Q17, Q38; Shells
 * worktree-management/22): Sessions, Starts, Fortsetzen und offene Terminals.
 * Freie Sessions aus der bestätigten Rückfrage beendet Minimap vor dem ersten
 * Schritt, der etwas ändert; wie, sagt der Rückruf `end` (der Zusammenbau gibt
 * das Beenden aus `quit`, Git kennt es nicht). Die Regel steht in
 * `src/shared/git/worktree-holds.ts`.
 */
import type { SessionId } from '../../shared/brands'
import { blocked, worktreeHolds, type WorktreeHolds } from '../../shared/git/worktree-holds'
import { cwdMatches, sameFolder, type PathPlatform } from '../../shared/path-containment'
import type { Session } from '../../shared/session'

/** Was die Sessions im Worktree braucht: die Sessions der Umgebung und was die Terminals gerade starten oder fortsetzen. */
interface SessionActivity {
  sessions: {
    environmentSessions(
      environmentPath: string,
      options: { fresh: boolean }
    ): Promise<readonly Pick<Session, 'id' | 'worktree' | 'location' | 'status'>[]>
  }
  terminals: { isStartingIn(folder: string): boolean; isResuming(sessionId: string): boolean }
}

/** Was „ist eine Shell im Worktree offen?“ braucht: die Startordner der Shells, die noch nicht beendet sind. */
interface ShellActivity {
  terminals: { shellFolders(): readonly string[] }
}

/** Alles, was den Worktree hält, und wie Minimap eine freie Session beendet (`false`: Sie arbeitet inzwischen oder endete nicht). */
export type WorktreeActivity = SessionActivity &
  ShellActivity & {
    end(sessionId: SessionId): Promise<boolean>
  }

/**
 * Was den Worktree `path` gerade hält, frisch gelesen: seine Sessions (derselbe
 * Ordner, wie Git und die Session ihn auch schreiben, `sameFolder`), ein Start
 * dort und Shells in seinem Ordner oder darunter (`cwdMatches`). Ein Start einer
 * Shell, der gerade erst geprüft wird, fehlt hier noch (Ticket 15).
 */
export function holdsIn(
  environmentPath: string,
  { sessions, terminals }: SessionActivity & ShellActivity,
  platform: PathPlatform
): (path: string) => Promise<WorktreeHolds> {
  return async (path) => {
    const listed = await sessions.environmentSessions(environmentPath, { fresh: true })
    const inside = listed
      .filter((session) => session.worktree !== undefined && sameFolder(session.worktree, path, platform))
      .map(({ id, status, location }) => ({ id, status, location, resuming: terminals.isResuming(id) }))
    const shells = terminals.shellFolders().filter((folder) => cwdMatches(path, folder, platform)).length
    return worktreeHolds(inside, shells, terminals.isStartingIn(path) ? 1 : 0)
  }
}

/**
 * War oder ist im Worktree `path` etwas, dessen Arbeit `worktree remove --force`
 * mitnähme (Q42)? Jede Session, die die Liste dort nennt, auch eine beendete,
 * ein Start und jede offene Shell darin.
 */
export function usedIn(
  environmentPath: string,
  { sessions, terminals }: SessionActivity & ShellActivity,
  platform: PathPlatform
): (path: string) => Promise<boolean> {
  return async (path) => {
    const listed = await sessions.environmentSessions(environmentPath, { fresh: true })
    return (
      listed.some((session) => session.worktree !== undefined && sameFolder(session.worktree, path, platform)) ||
      terminals.isStartingIn(path) ||
      terminals.shellFolders().some((folder) => cwdMatches(path, folder, platform))
    )
  }
}

/** Was Aufräumen und Entfernen über das Halten wissen: frisch lesen, beenden und die bestätigten freien Sessions. */
export interface WorktreeGuard {
  holds(path: string): Promise<WorktreeHolds>
  end(sessionId: SessionId): Promise<boolean>
  /** Die freien Sessions, die die Rückfrage unter „Wird beendet“ nannte. */
  confirmed: readonly SessionId[]
}

export function guardOf(
  environmentPath: string,
  activity: WorktreeActivity,
  platform: PathPlatform,
  confirmed: readonly SessionId[]
): WorktreeGuard {
  return { holds: holdsIn(environmentPath, activity, platform), end: (id) => activity.end(id), confirmed }
}

/**
 * Beendet die freien Sessions `ending`, eine nach der anderen, und sieht danach
 * frisch nach. `false`: Eine endete nicht (etwa weil sie inzwischen arbeitet),
 * oder danach hält den Worktree wieder etwas; dann ändert der Aufrufer nichts.
 * Eine eben beendete, die die Liste noch kurz als frei nennt, hält nicht mehr.
 */
export async function endFreeSessions(
  path: string,
  guard: Pick<WorktreeGuard, 'holds' | 'end'>,
  ending: readonly SessionId[]
): Promise<boolean> {
  if (ending.length === 0) return true
  for (const sessionId of ending) if (!(await guard.end(sessionId))) return false
  const after = await guard.holds(path)
  return !blocked(after) && after.ending.every((sessionId) => ending.includes(sessionId))
}
