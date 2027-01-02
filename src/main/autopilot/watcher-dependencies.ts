import type { IncrementReader } from '../ports/increment-plan'
import type { AutopilotProfile } from '../ports/autopilot-profile'
import type { FeatureMarkWrite } from '../../shared/workflow/model'
import type { WorktreeView } from '../../shared/git/worktrees'
import type { WorkflowConfig, WorkflowSnapshot } from '../../shared/workflow/model'
import type { FileReason } from '../ports/environment-files'
import type { Logger } from '../ports/logger'
import type { AutopilotLocks } from '../ports/autopilot-locks'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { TicketStartSettings } from './start-ticket'
import type { UnattendedStartOutcome } from '../../shared/autopilot/unattended-start'
import type { Session, StopSessionResult } from '../../shared/session'
import type { PathPlatform } from '../../shared/path-containment'
import type { Connection } from '../ports/connection'
import type { AutopilotView } from '../../shared/autopilot/runs'
import type { AskedQuestion, HeldSession, UnsentDecision } from '../../shared/autopilot/run-waits'
import type { AskAutopilotQuestion } from '../ports/autopilot-questions'
import type { LimitOfStart } from './limit-store'
import type { AccountNeedOfStart } from './account-wait'
import type { SyncHooks } from './sync'
import type { HandedPullDependencies } from './handed-pulls'
import type { TicketClaims } from '../ports/ticket-claims'

/** Was der Wächter von außen braucht. Kommt aus dem Zusammenbau (`app/autopilot-parts.ts`). */
export interface AutopilotDependencies extends SyncHooks {
  increments?: IncrementReader
  /** Übergebene Pull Requests (remote-control/24); ohne GitHub fehlen sie. */
  handed?: HandedPullDependencies | undefined
  /** Der Start ohne Klick (always-on-agents/03). */
  start(environmentPath: AbsolutePath, ticket: string, settings: TicketStartSettings): Promise<UnattendedStartOutcome>
  /** Beendet die Session eines Laufs an der Zeitgrenze (laufgrenzen/05), über den Session-Dienst. */
  stopSession(sessionId: SessionId): Promise<StopSessionResult>
  /** Schreibt den Grenzstopp in die Kopie des Tickets im Worktree (`limit-note.ts`); `reason`, wenn es nicht gelang. */
  noteLimit(worktree: string, ticket: string, minutes: number): Promise<{ reason?: FileReason }>
  /** Reserviert das Ticket vor jedem Start gegen die Workflow-Auslöser (workflows/28). */
  claimTicket: TicketClaims['claim']
  merged?(root: AbsolutePath, tip: string): Promise<boolean>
  locks?: AutopilotLocks | undefined
  /** Das Konto der Starts und sein Limit (mehrere-konten/10); ohne wartet der Wächter nie darauf. */
  limitOf?: LimitOfStart | undefined
  /** Ob dieses Konto den Nutzer braucht (mehrere-konten/04, 08); ohne sagt es erst der Start. */
  accountNeed?: AccountNeedOfStart | undefined
  store: AutopilotProfile['store']
  /** Der Verlauf der Läufe (always-on-agents/07). */
  runs: AutopilotProfile['runs']
  workflowConfigOf(environmentPath: AbsolutePath): Promise<WorkflowConfig>
  /** Der Stand des Boards mit den geltenden Fassungen aus den Worktrees, wie die Fenster ihn bekommen. */
  boardOf(environmentPath: AbsolutePath, root: string): Promise<WorkflowSnapshot>
  /** Die Worktrees der Umgebung; `undefined`, solange sie kein Fenster gemeldet hat. */
  worktreesOf(environmentPath: AbsolutePath): readonly WorktreeView[] | undefined
  /** Die Sessions der Umgebung, `fresh` neu gelesen; `undefined`, solange ihr Status nicht bekannt ist. */
  pendingStarts?(root: AbsolutePath): import('../../shared/autopilot/slots').PendingStart[]
  sessionsOf(environmentPath: AbsolutePath, fresh?: boolean): Promise<readonly Session[] | undefined>
  /** Nur die Chats der App, für einen Rechner ohne Claude (`ticketHeld`); `undefined`, solange sie nicht lesbar sind. */
  chatsOf(environmentPath: AbsolutePath): readonly Session[] | undefined
  /**
   * Der Worktree des Tickets aus einem frischen `git worktree list`
   * (`worktrees.ticketWorktree`): ob der Worktree eines Fehlstarts aufgeräumt
   * ist oder die Worktrees ihn nur noch nicht melden (Q37). Aufgeräumt nur bei
   * `undefined` (Git nennt keinen); ein Grund, etwa `git-unavailable`, oder ein
   * Wurf zählt als vorhanden (Q84).
   */
  ticketWorktree(environmentPath: AbsolutePath, ticket: string): Promise<string | { reason: string } | undefined>
  /**
   * Die Sessions mit offener Entscheidungsanmeldung oder Rückfrage (agent-driven-interactions/22, Q94): angehalten, bis der Nutzer
   * antwortet. Ohne gilt keine als wartend.
   */
  decidingSessions?(environmentPath: AbsolutePath): Promise<readonly string[]>
  /** Sessions, deren freigegebene Entscheidung oder Antwort sicher nicht hinausging, mit Grund (cli-aufrufe/53). */
  unsentDecisions?(environmentPath: AbsolutePath): Promise<readonly UnsentDecision[]>
  /** Sessions, die Minimap eben mit einer Antwort fortsetzte: Bis die Liste sie arbeitend zeigt, vergeht noch etwas. */
  resumedSessions?(environmentPath: AbsolutePath): Promise<readonly HeldSession[]>
  /** Chats, die auch beendet von selbst weitermachen: Minimap weckt sie, oder ihr Agent wartet auf den Nutzer (remote-control/543). */
  wakingSessions?(environmentPath: AbsolutePath): Promise<readonly string[]>
  /** Die gestellten Rückfragen aus den Tickets (agent-inbox/13). */
  askedQuestions?(environmentPath: AbsolutePath): Promise<readonly AskedQuestion[]>
  /** Stellt dem Nutzer eine neue Zeile `**Frage:**`; ohne (kein Fenster) endet der Lauf mit *Frage offen*. */
  askQuestion?: AskAutopilotQuestion | undefined
  /** Markiert Features für den Autopilot in ihrer `spec.md` (`setFeatureMark`), für den Umzug (Q109). */
  markFeatures(environmentPath: AbsolutePath, features: readonly string[]): Promise<FeatureMarkWrite[]>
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
