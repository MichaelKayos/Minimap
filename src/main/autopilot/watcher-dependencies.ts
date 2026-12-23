import type { IncrementReader } from '../ports/increment-plan'
import type { AutopilotProfile } from '../ports/autopilot-profile'
import type { FeatureAutopilotWrite } from '../../shared/workflow/model'
import type { WorktreeView } from '../../shared/git/worktrees'
import type { WorkflowConfig, WorkflowSnapshot } from '../../shared/workflow/model'
import type { Logger } from '../ports/logger'
import type { AutopilotLocks } from '../ports/autopilot-locks'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { TicketStartSettings } from './start-ticket'
import type { UnattendedStartOutcome } from '../../shared/autopilot/unattended-start'
import type { Session } from '../../shared/session'
import type { PathPlatform } from '../../shared/path-containment'
import type { Connection } from '../ports/connection'
import type { AutopilotView } from '../../shared/autopilot/runs'
import type { SyncHooks } from './sync'

/** Was der Wächter von außen braucht. Kommt aus dem Zusammenbau (`app/autopilot-parts.ts`). */
export interface AutopilotDependencies extends SyncHooks {
  increments?: IncrementReader
  /** Der Start ohne Klick (always-on-agents/03). */
  start(environmentPath: AbsolutePath, ticket: string, settings: TicketStartSettings): Promise<UnattendedStartOutcome>
  merged?(root: AbsolutePath, tip: string): Promise<boolean>
  locks?: AutopilotLocks | undefined
  store: AutopilotProfile['store']
  /** Der Verlauf der Läufe (always-on-agents/07). */
  runs: AutopilotProfile['runs']
  workflowConfigOf(environmentPath: AbsolutePath): Promise<WorkflowConfig>
  /** Der Stand des Boards mit den geltenden Fassungen aus den Worktrees, wie die Fenster ihn bekommen. */
  boardOf(environmentPath: AbsolutePath, root: string): Promise<WorkflowSnapshot>
  /** Die Worktrees der Umgebung; `undefined`, solange sie kein Fenster gemeldet hat. */
  worktreesOf(environmentPath: AbsolutePath): readonly WorktreeView[] | undefined
  /** Die Sessions der Umgebung; `undefined`, solange ihr Status nicht bekannt ist. */
  sessionsOf(environmentPath: AbsolutePath): Promise<readonly Session[] | undefined>
  /**
   * Der Worktree des Tickets aus einem frischen `git worktree list`
   * (`worktrees.ticketWorktree`): ob der Worktree eines Fehlstarts aufgeräumt
   * ist oder die Worktrees ihn nur noch nicht melden (Q37). Aufgeräumt nur bei
   * `undefined` (Git nennt keinen); ein Grund, etwa `git-unavailable`, oder ein
   * Wurf zählt als vorhanden (Q84).
   */
  ticketWorktree(environmentPath: AbsolutePath, ticket: string): Promise<string | { reason: string } | undefined>
  /**
   * Die Sessions mit offener Entscheidungsanmeldung (agent-driven-interactions/22, Q94): angehalten, bis der Nutzer
   * antwortet. Ohne gilt keine als wartend.
   */
  decidingSessions?(environmentPath: AbsolutePath): Promise<readonly string[]>
  /** Markiert Features für den Autopilot in ihrer `spec.md` (`setFeatureAutopilot`), für den Umzug (Q109). */
  markFeatures(environmentPath: AbsolutePath, features: readonly string[]): Promise<FeatureAutopilotWrite[]>
  /** Merkt eine Session als „automatisch“ (`sessions.markAutomatic`), die nach `launched` im Worktree auftauchte. */
  markAutomatic(sessionId: SessionId): void
  /** Schickt einem Fenster den Stand mit den Läufen (`autopilot.changed`). */
  publish(page: Connection, state: AutopilotView): void
  /** Ruft `closed`, sobald das Fenster zu ist oder neu lädt; sofort, wenn es das schon ist. */
  whenClosed(page: Connection, closed: () => void): void
  now(): number
  /** Ruft `run` einmal nach `ms`; gibt zurück, wie man es absagt. Ab Werk `setTimeout`. */
  later?(ms: number, run: () => void): () => void
  /** Für `folderKey`: derselbe Ordner, wie ihn Fenster, Git und Sessions verschieden schreiben. */
  platform: PathPlatform
  log: Pick<Logger, 'error'>
  collectMs?: number
}
