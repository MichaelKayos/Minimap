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
import { blocked, worktreeHolds, type EndFree, type WorktreeHolds } from '../../shared/git/worktree-holds'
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

/** Alles, was den Worktree hält, und wie Minimap eine freie Session beendet (`EndFree`). */
export type WorktreeActivity = SessionActivity &
  ShellActivity & {
    end(sessionId: SessionId): Promise<EndFree>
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
  end(sessionId: SessionId): Promise<EndFree>
  /** Wartet zwischen zwei Blicken, bis eine beendete Session nicht mehr läuft; Tests geben eins ohne Zeit. */
  wait?: (ms: number) => Promise<void>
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

/** So lange wartet Minimap höchstens, bis eine beendete Session nicht mehr läuft: Ihr Prozess endet erst nach `claude stop`. */
const SETTLE_TRIES = 20
const SETTLE_INTERVAL_MS = 500

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * Beendet die freien Sessions `ending`, eine nach der anderen, und wartet, bis
 * keine davon mehr läuft (höchstens `SETTLE_TRIES` Blicke). `running`: Eine
 * arbeitet inzwischen, oder danach hält den Worktree etwas anderes; `stop-failed`:
 * Das Beenden scheiterte, oder sie lief nach der Frist noch. Dann ändert der
 * Aufrufer nichts.
 */
export async function endFreeSessions(
  path: string,
  guard: Pick<WorktreeGuard, 'holds' | 'end' | 'wait'>,
  ending: readonly SessionId[]
): Promise<'ended' | 'running' | 'stop-failed'> {
  if (ending.length === 0) return 'ended'
  for (const sessionId of ending) {
    const ended = await guard.end(sessionId)
    if (ended !== 'ended') return ended === 'working' ? 'running' : 'stop-failed'
  }
  return settled(path, guard, ending)
}

/** Wartet, bis keine der beendeten Sessions `ending` mehr läuft; hält inzwischen etwas anderes den Worktree: `running`. */
async function settled(
  path: string,
  guard: Pick<WorktreeGuard, 'holds' | 'wait'>,
  ending: readonly SessionId[]
): Promise<'ended' | 'running' | 'stop-failed'> {
  const wait = guard.wait ?? pause
  for (let tries = 1; tries <= SETTLE_TRIES; tries++) {
    if (tries > 1) await wait(SETTLE_INTERVAL_MS)
    const step = settleStep(await guard.holds(path), ending)
    if (step !== 'waiting') return step
  }
  return 'stop-failed'
}

/** Ein Blick nach dem Beenden: Läuft noch eine der beendeten Sessions, wird weiter gewartet. */
function settleStep(after: WorktreeHolds, ending: readonly SessionId[]): 'ended' | 'running' | 'waiting' {
  if (blocked(after) || after.ending.some((sessionId) => !ending.includes(sessionId))) return 'running'
  return after.ending.length === 0 ? 'ended' : 'waiting'
}
