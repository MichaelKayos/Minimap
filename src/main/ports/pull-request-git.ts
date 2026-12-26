/**
 * Was die Erweiterung „Pull Requests“ in einer Umgebung von Git und der Plattform braucht (`PullRequestGit`): den Stand lesen und
 * abgleichen, veröffentlichen, zusammenführen, dazu nur bei GitHub Ansprüche und das Label der Fastlane. Jede Antwort nennt Wert oder Grund.
 */
import type { WorkflowRequest, WorkflowReport } from '../../shared/pr-actions'
import type { HandoverMove, HandoverRefusal } from '../../shared/pull-request-handover'
import type { PrPlatform } from '../../shared/pr-platform'
import type { PrRemote } from '../../shared/pr-remote'
import type { SyncProblem } from '../../shared/pull-request-view'
import type { LabelLooks } from '../../shared/pr-labels'
import type { PrAction, PrInspection, PrReason, PullRequest } from '../../shared/pull-requests'
import type { ClaimRemote, ClaimReply } from './pull-request-claims'
import type { PullRequestPlatform } from './pull-request-platform'
import type { KnownPulls, PullsReply } from './pull-request-watch'

/** Welcher PR auf welcher Plattform. */
type PlatformRef = Pick<PrPlatform, 'kind' | 'repository' | 'number'>

export type PrWrite = Extract<PrAction, { kind: 'push' | 'publish' | 'merge' }>
export type PrReply<T> = { value: T } | { reason: PrReason }
export type PullRefresh = { value: { items: PullRequest[]; login: string } } | { reason: SyncProblem }
/** Der Pull Request danach, wie GitHub ihn nennt. */
export type HandoverReply =
  | { value: PullRequest }
  | { reason: Exclude<HandoverRefusal, 'busy' | 'missing' | 'unpushed'> }
export interface HandoverOrder {
  number: number
  /** `check` ändert nichts und gelingt nur, solange der Autopilot auf eine Antwort wartet. */
  move: HandoverMove | 'check'
  /** Ob der frisch gelesene Stand die Übergabe erlaubt. */
  may(pr: PullRequest): boolean
}
export interface CommitFile {
  commit: string
  path: string
}
/** Ein Branch, der nicht in main enthalten ist (remote-control/32). */
export interface BranchTip {
  name: string
  commit: string
  /** Zeitpunkt des letzten Commits (ms seit 1970). */
  at: number
  /** `origin` ist weiter als der lokale Branch; `commit` ist dann der von `origin`. */
  behindOrigin: boolean
  /** Texte der Datensätze, die diesen Branch nennen, an seinem Commit und auf main. */
  records: string[]
  onMain: string[]
  /** Commits vor und hinter main. */
  ahead: number
  behind: number
}
export interface GitBranches {
  tips: BranchTip[]
  /** Pfade der Datensätze auf main, deren Arbeit dort angekommen ist. */
  landed: string[]
}
/** Fastlane an oder aus (workflows/87). `looks`: wie das Label aussieht, wenn es im Repository noch fehlt. */
export interface FastlaneChange {
  on: boolean
  looks: LabelLooks
}

/** Alles, was das Label braucht: Repository und Nummer; ohne `github` liegt er nicht auf GitHub. */
interface LabelledPull {
  github: Pick<PrPlatform, 'repository' | 'number'> | null
}

export interface PullRequestGit {
  /** Die Branches mit ihren Datensätzen, ohne Netz und ohne etwas zu ändern; ohne main keine. */
  branches?(env: string): Promise<GitBranches | undefined>
  /** Holt die Branches von `origin`. `none`: Es gibt keinen Git-Server. */
  fetch?(env: string): Promise<{ value: true } | { reason: 'none' | 'failed' }>
  workflows?(env: string, input: WorkflowRequest): Promise<PrReply<WorkflowReport>>
  interact?(env: string, pr: PullRequest, request: PrRemote): Promise<PrReply<PullRequest>>
  /** `signal` beendet auch das Programm der Plattform. */
  inspect(env: string, pr: PullRequest, signal?: AbortSignal): Promise<PrReply<PrInspection>>
  /** `linked`: gekoppelte PRs; was in der Liste fehlt und zum Repository aus `origin` gehört, liest er einzeln nach. */
  sync(
    env: string,
    signal?: AbortSignal,
    linked?: readonly PlatformRef[]
  ): Promise<PrReply<{ items: PullRequest[]; login: string | null }>>
  /** Die offenen Pull Requests frisch von GitHub, ohne etwas zu ändern (`GitHubClient.refresh`). */
  refresh?(env: string, known: readonly PullRequest[]): Promise<PullRefresh>
  /** Texte aus Commits, vom Rechner und sonst von GitHub. */
  texts?(env: string, files: readonly CommitFile[]): Promise<(string | undefined)[] | undefined>
  /** Setzt oder entfernt die Labels der Übergabe (remote-control/23). */
  handOver?(env: string, order: HandoverOrder): Promise<HandoverReply>
  /** Der Vergleich nur aus lokalen Commits, ohne die Plattform zu fragen. */
  local?(env: string, pr: PullRequest): Promise<PrReply<PrInspection>>
  /** Holt die Commits eines PRs mit Git, ohne einen Branch zu ändern. */
  fetchCommits?(env: string, pr: PullRequest): Promise<PrReply<true>>
  /** Die Plattform, zu der `origin` gehört. */
  platform?(env: string): Promise<PrPlatform['kind'] | undefined>
  /** Dieselben Vorgänge, dazu mit einer weiteren Plattform; welche gilt, entscheidet `origin`. */
  withPlatform?(other: (env: string) => PullRequestPlatform): PullRequestGit
  /** Der Stand für die Ereignisse (workflows/71); `known` eines anderen Repositorys gilt nicht. */
  watched(env: string, known?: KnownPulls): Promise<PullsReply>
  /** Der Zugang zu den Ansprüchen im Repository der Umgebung (workflows/85). */
  claims(env: string): Promise<ClaimReply<ClaimRemote>>
  /** Setzt oder entfernt das Label der Fastlane, nur auf Klick eines Menschen; steht es schon so, ist es getan. */
  fastlane(env: string, pr: LabelledPull, change: FastlaneChange): Promise<PrReply<true>>
  run(env: string, pr: PullRequest, action: PrWrite): Promise<PrReply<PullRequest>>
}
