/**
 * „Erneut starten“ (always-on-agents, Q36): wann es ablehnt, bevor es den Start versucht, und wie es endet. Reine
 * Funktionen; ausgeführt von `src/main/autopilot/retry.ts`.
 */
import type { SessionId } from '../brands'
import { ticketWorktreeAmong } from '../git/worktree-preselect'
import type { WorktreeView } from '../git/worktrees'
import { folderKey, type PathPlatform } from '../path-containment'
import type { Session } from '../session'
import { isLiveSession } from '../workflow/board'
import { ticketLocation } from '../workflow/markdown'
import { CLAIM_REASONS, goesOnIn } from '../workflow/ticket-claim'
import { isWorkingSession } from './queue'
import { UNATTENDED_START_REASONS, type UnattendedStartReason } from './unattended-start'
import type { HeldStart, WatchFacts } from './watch'

/**
 * Warum „Erneut starten“ nichts startet, bevor es den Start versucht:
 * `starting`, wenn ein Start des Tickets läuft oder gerade gelang (die Session
 * ist noch nicht gelistet); `unknown`, solange die Session-Liste, die Worktrees
 * oder der Status einer Session im Worktree des Tickets unbekannt sind (Q75);
 * `worktree-missing`, wenn Git den Worktree des Tickets führt, sein Ordner aber
 * fehlt (Q77: kein zweiter Worktree); `working`, wenn im Worktree eine Session
 * *läuft* oder *braucht dich*. Neben einer freien startet es: Das Ticket ist
 * dann hängengeblieben (Q13, Q55). `diverged`: Der Branch ist gegenüber dem
 * Remote auseinandergelaufen (Q100, `retry.ts`).
 */
type RetryRefusal = 'starting' | 'unknown' | 'worktree-missing' | 'working' | 'diverged'

/**
 * Wie „Erneut starten“ endet (Q36): die neue Session oder der Grund, warum
 * keine startete (`RetryRefusal`, `workflow` oder `journal` wie in `HeldStart`, oder der Grund des Starts). Ursache, Zeit
 * und Ausgabe eines Fehlstarts stehen danach im Stand (`stuck`).
 */
export type RetryOutcome =
  | { sessionId: SessionId }
  | { reason: UnattendedStartReason | RetryRefusal | HeldStart['reason'] }

/** Die Gründe von `RetryOutcome`, für das Schema im Vertrag; `worktree-missing` ist auch ein Grund des Starts. */
export const RETRY_REASONS = [
  ...UNATTENDED_START_REASONS,
  ...(['starting', 'unknown', 'working', 'diverged'] as const),
  ...CLAIM_REASONS
] as const

/**
 * Ob „Erneut starten“ das Ticket jetzt nicht starten darf, und warum;
 * `undefined`: Es darf. `worktrees` und `sessions` fehlen, solange sie
 * unbekannt sind. Pfade plattformfest verglichen (`folderKey`).
 */
export function retryRefusal(
  ticket: string,
  {
    starting,
    settling,
    worktrees,
    sessions,
    awaited = [],
    platform
  }: Pick<WatchFacts, 'starting' | 'settling'> & {
    worktrees: readonly Pick<WorktreeView, 'path' | 'owner' | 'state' | 'since'>[] | undefined
    sessions: readonly (Parameters<typeof isWorkingSession>[0] & Pick<Session, 'worktree'>)[] | undefined
    /** Wer auch beendet weitermacht (`awaitedSessions`). */
    awaited?: readonly string[]
    platform: PathPlatform
  }
): RetryRefusal | undefined {
  if (starting.has(ticket) || settling.some((one) => one.ticket === ticket)) return 'starting'
  if (!worktrees || !sessions) return 'unknown'
  const location = ticketLocation(ticket)
  const worktree = location && ticketWorktreeAmong(worktrees, location)
  if (!worktree) return undefined
  if (worktree.state?.kind === 'missing') return 'worktree-missing'
  const key = folderKey(worktree.path, platform)
  const inside = sessions.filter(
    (session) => session.worktree !== undefined && folderKey(session.worktree, platform) === key
  )
  if (inside.some((session) => isLiveSession(session) && session.status === undefined)) return 'unknown'
  return inside.some((one) => isWorkingSession(one) || goesOnIn(one, awaited)) ? 'working' : undefined
}
