/** Was die Workflow-Läufe einer Umgebung aus dem Zusammenbau bekommen (workflow-board/77); ein Teil entsteht erst mit den Routen. */
import type { Logger } from '../../ports/logger'
import type { AbsolutePath, SessionId } from '../../../shared/brands'
import type { StartableAgent } from '../../../shared/contract/workflow-runs'
import type { CoreEvent } from '../../../shared/contract/events'
import type { TrackActivity } from '../../../shared/registration'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import type { BoardConfig } from '../../ports/board-config'
import type { ContributedSources, ContributedWorkflows } from '../../ports/contributed-workflows'
import type { Disposable } from '../../ports/disposable'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { EventSink } from '../../ports/event-sink'
import type { GitReview, GitWorkflow, GitWorktrees } from '../../ports/git'
import type { HaltSessions } from '../../ports/halt-sessions'
import type { PullRequestClaims } from '../../ports/pull-request-claims'
import type { PullRequestFacts } from '../../ports/pull-request-facts'
import type { ClaimTicket } from '../../ports/ticket-claims'
import type { TicketLane } from '../../ports/ticket-lane'
import type { WindowRegistry } from '../../ports/window-registry'
import type { WorkflowCipher } from '../../ports/workflow-cipher'
import type { WorkflowDecisions } from '../../ports/workflow-decisions'
import type { WorkflowProfile } from '../../ports/workflow-profile'
import type {
  Interceptors,
  PrepareWorkspace,
  SessionActivity,
  TriggerSources,
  WorkflowAuthority,
  WorkflowExecutor
} from '../../workflows'
import type { Board } from '../board'

export interface RunActors {
  prepareWorkspace?: PrepareWorkspace | undefined
  /** Entfernt die Worktrees beendeter Läufe, die genau einen Commit prüften (checks/05). */
  releaseWorkspaces?: ((environment: AbsolutePath, runs: () => readonly WorkflowRun[]) => Promise<void>) | undefined
  executors: WorkflowExecutor[]
  authority: WorkflowAuthority
  /** Womit ein Auftrag gerade starten kann, für die Wahl im Editor (workflows/82). */
  agents?: ((environment: AbsolutePath) => StartableAgent[]) | undefined
  /** Ob die Session eines geprüften Schritts noch arbeitet (workflows/73). */
  sessionActivity?: ((environment: AbsolutePath, session: SessionId) => Promise<SessionActivity>) | undefined
  /** Beendet und weckt die Sessions angehaltener Läufe (workflows/84). */
  haltTickets?: HaltSessions | undefined
  haltSessions?: HaltSessions | undefined
  /** Ob die Anbieter noch geprüft werden (workflows/74). */
  checking?: (() => boolean) | undefined
  /** Ob jeder Agentenschritt ohne Menschen starten kann (workflows/74). */
  unattended?: ((environment: AbsolutePath, definitions: readonly WorkflowDefinition[]) => boolean) | undefined
}

/** Was die Auslöser vom Strom brauchen: jedes Ereignis und das Nachlesen, wie eine Verbindung es sieht. */
export interface TriggerFeed {
  accepts?(event: CoreEvent): boolean
  every(handler: (event: CoreEvent) => void): () => void
  since: NonNullable<TriggerSources['since']>
}

/** Die Worktrees dieser Umgebung, wie Git sie zuletzt nannte. */
export const worktreesOf =
  ({ worktrees }: Pick<RunParts, 'worktrees'>, environment: AbsolutePath) =>
  (): readonly AbsolutePath[] =>
    (worktrees?.rootsOf?.(environment) ?? []) as readonly AbsolutePath[]

export interface RunParts {
  /** Die offenen Umgebungen, mit Fenster oder ohne: Nur in ihnen tickt etwas. */
  opener: { openEnvironments(): readonly AbsolutePath[] }
  trackActivity?: TrackActivity | undefined
  board?: Board | undefined
  worktrees?:
    | (Pick<GitWorktrees, 'details' | 'ticketWorktree'> & Partial<Pick<GitWorktrees, 'onViewsChanged' | 'rootsOf'>>)
    | undefined
  /** HEAD für die Auslöser auf Git und der geprüfte Commit eines Tickets (Port `Git`, architecture/134). */
  git: { workflow: Pick<GitWorkflow, 'head'>; review?: Pick<GitReview, 'head'> | undefined }
  files: EnvironmentFiles
  boardConfig: BoardConfig
  workflows: WorkflowProfile
  registry: Pick<WindowRegistry, 'environmentPages'>
  workflowCipher?: WorkflowCipher | undefined
  workflowActors?: RunActors | undefined
  /** Der Ticket-Autopilot hält ebenso für eine Fastlane an (workflows/89). */
  autopilot?:
    | { ticketLane(environment: AbsolutePath, sessions: HaltSessions, usable: () => boolean): TicketLane }
    | undefined
  /**
   * Benannte Entscheidungen der Interaktionsseiten für wartende Zweige (agent-driven-interactions/22), aus dem Behälter
   * der Beiträge; fehlt er, startet kein Workflow mit einem Entscheidungsschritt. Der Stand der Pull Requests für
   * geprüfte Bedingungen (workflows/73) kommt ebenso; fehlt er, gilt keine als erfüllt. Die Ansprüche auf Pull Requests
   * (workflows/85) auch; fehlen sie, startet dort kein Autopilot. Dazu die Fassungen aus Erweiterungen (ADR 0068).
   */
  contributions?:
    | {
        workflowDecisions(): WorkflowDecisions | undefined
        pullRequestFacts(): PullRequestFacts | undefined
        pullRequestClaims(): PullRequestClaims | undefined
        workflowDefinitions?: ContributedWorkflows | undefined
        /** Die Dateien hinter einer Fassung aus einer Erweiterung (checks/11). */
        workflowSources?: ContributedSources | undefined
        workflowRunEnded?: ((environment: AbsolutePath, run: WorkflowRun) => void) | undefined
      }
    | undefined
  /** Ereignisse der Läufe, Aufgaben und Aktivierungen (architecture/128). */
  events?: Pick<EventSink, 'publish'> | undefined
  /** Der Strom im Hauptprozess und das Journal: Auslöser und Warteknoten hören darauf (architecture/129). */
  feed?: TriggerFeed | undefined
  /** Reserviert ein Ticket gegen den Autopiloten, bevor ein Auslöser darauf startet (workflows/28). */
  claimTicket(environment: AbsolutePath, ticket: string): ReturnType<ClaimTicket>
  /** Die Sessions einer Umgebung sind neu gelesen: Auslöser, die auf ihren Status warten, versuchen es noch einmal. */
  list?: { onListed(listener: (environment: AbsolutePath) => void): Disposable } | undefined
  /** Die Eingreifer der App vor Lauf und Aufgabe (architecture/136). */
  interceptors?: Interceptors | undefined
  /** Nennt das Ereignis etwas aus Minimaps Datenordner (agenten-zugriff/65)? Es startet dann nichts. */
  closedEvent(event: CoreEvent): Promise<boolean>
  /** Wohin ein Strom der Läufe meldet, dass er nicht lesen konnte. */
  log?: Pick<Logger, 'error'> | undefined
}
