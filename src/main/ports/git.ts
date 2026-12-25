/**
 * Port `Git` (architecture/134, Plan E6): der eine Weg zu Git für jeden Verbraucher im Hauptprozess. Gegliedert nach
 * Aufgaben, nicht nach Befehlen: `worktrees`, `checkout`, `review`, `workflow`, `nativeFolders`, `inbox`. Gebaut in der
 * festen Erweiterung Git (`src/main/ipc/plugins/git/service.ts`) über `src/main/git` und die rohen Ports `GitCli` und
 * `GitFiles`; der Zusammenbau reicht ihn an Autopilot, Sessions, Workflows, Inbox, Review und Routen. Die Logik unter
 * `src/main/git` und die rohen Ports kennt sonst niemand (Lint-Test `ordner-des-hauptprozesses.test.ts`).
 *
 * Ein Ergebnis hält den Wert oder einen Grund aus einer geschlossenen Menge (`GitResult`), nie einen Exit-Code oder
 * `null`/`undefined` als Wächter. Der Wert eines Befehls ist seine Ausgabe, wenn `git` mit 0 endete; was sie bedeutet,
 * entscheiden weiter die Wörter aus `src/shared/git/*`. Es gibt hier keinen Befehl, den `GitCli` nicht schon hat
 * (ADR-Regel von `GitWriteCommands`).
 */
import type { AbsolutePath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { CheckoutStatus } from '../../shared/git/checkout-status'
import type { checkoutState } from '../../shared/git/checkout-ids'
import type { reviewScope } from '../../shared/git/file-review'
import type { GitRunReason } from '../../shared/git/git-availability'
import type { ReviewDiff, ReviewDiffRequest } from '../../shared/git/review-diff'
import type { CommittedFile, WorktreeDetails, WorktreeDetailsReason } from '../../shared/git/worktree-details'
import type { Ticket } from '../../shared/workflow/model'
import type { InferOutput } from 'valibot'
import type { GitWorktrees } from './git-worktrees'
import type { NativeFolders } from './native-folders'

export type { GitWorktrees, PrepareAgain } from './git-worktrees'

/** Warum ein Befehl keinen Wert gab: die Gründe von `GitRun`, dazu `exit`, wenn `git` mit einem anderen Code endete. */
export type GitReason = GitRunReason | 'exit'

/** Ein Ergebnis des Ports: der Wert oder ein Grund aus einer geschlossenen Menge. */
export type GitResult<T, R extends string = GitReason> = { value: T } | Refused<R>

/** Der Stand einer Arbeitskopie, wie `api.git.state` ihn gibt (architecture/132). */
type CheckoutState = InferOutput<typeof checkoutState>

/** Stand, Branch und Kennung einer Arbeitskopie, aus `git status` und den Dateien des Git-Ordners. */
export interface GitCheckout {
  /** Der Zustand des Checkouts, zu dem `start` gehört; `unreadable` ohne Repo und bei jedem Fehler. */
  status(start: string): Promise<GitResult<CheckoutStatus, 'unreadable'>>
  /**
   * Der volle HEAD des Ordners, sobald er feststeht: `unsettled`, solange eine Git-Sperre steht oder nichts lesbar
   * ist; `not-a-repository` außerhalb eines Repositorys.
   */
  settled(start: string): Promise<GitResult<string, 'not-a-repository' | 'unsettled'>>
  /** Der Stand der Arbeitskopie `checkout` des Repositorys der Umgebung für `api.git.state` (architecture/132). */
  state(
    environment: string,
    checkout: string | undefined
  ): Promise<GitResult<CheckoutState, 'no-git' | 'not-a-repository' | 'unknown-checkout' | 'failed'>>
  /** Die Kennung des Worktrees `folder` der Umgebung (`.git/worktrees/<name>`), auch wenn sein Ordner schon fehlt. */
  idOfWorktree(environment: string, folder: string): Promise<GitResult<string, 'unknown-checkout'>>
}

type ReviewText = { text: string } | { reason: 'unreadable' | 'binary' | 'too-large' | 'unknown-worktree' }
type Details = ({ ok: true } & WorktreeDetails) | { ok: false; reason: WorktreeDetailsReason }
type Accepted = InferOutput<typeof reviewScope>

/** Diff, Text und Kopf eines Tickets und die angenommenen Dateien (verified-delivery). */
export interface GitReview {
  /** Der geprüfte Commit im Worktree des Tickets, nur ohne offene Änderungen außer Minimaps Prüfartefakten. */
  head(environment: AbsolutePath, item: Ticket): Promise<GitResult<string, 'unavailable'>>
  /** Die angenommenen Fassungen der Dateien eines Tickets im Worktree (`file-reviews.json`). */
  accepted(
    root: string,
    scope: Accepted
  ): Promise<GitResult<{ path: string; source: 'committed' | 'open'; stamp: string }[], 'unavailable'>>
  /** Eine eigene Lesung des Worktrees: Ansicht und Diff einer Datei daraus (die unabhängige Review). */
  read(
    root: string,
    path: string
  ): Promise<{ details: Details; diff: (input: ReviewDiffRequest) => Promise<ReviewDiff> }>
  diff(repo: string, input: ReviewDiffRequest): Promise<ReviewDiff>
  text(repo: string, input: ReviewDiffRequest): Promise<ReviewText>
}

/** Die Schritte der Workflows nach ADR 0021 und 0022 und was sie dafür lesen. */
export interface GitWorkflow {
  /** Ob die Konfiguration des Repos ohne externe Treiber, Hooks und umgelenkte Arbeitsordner ist (ADR 0021). */
  safe(repo: string): Promise<GitResult<boolean>>
  /** Die Ausgabe von `rev-parse HEAD`; `no-commit`, wenn es noch keinen Commit gibt. */
  head(repo: string): Promise<GitResult<string, GitReason | 'no-commit'>>
  currentBranch(repo: string): Promise<GitResult<string>>
  tip(repo: string, branch: string): Promise<GitResult<string>>
  /** Der Stand von `origin/<branch>`, wie ihn das letzte Holen ließ; holt nichts. */
  remoteTip(repo: string, branch: string): Promise<GitResult<string>>
  /** Holt genau diesen Branch von `origin` nach `origin/<branch>` (ADR 0029); kein anderer Branch, keine Tags. */
  fetchBranch(repo: string, branch: string): Promise<GitResult<string>>
  /** Spult den lokalen Branch auf `origin/<branch>` vor; `exit`, wenn das nicht geht oder er ausgecheckt ist. */
  advanceBranch(repo: string, branch: string): Promise<GitResult<string>>
  /** Spult den ausgecheckten Branch auf den Commit vor (`merge --ff-only`). */
  fastForward(folder: string, commit: string): Promise<GitResult<string>>
  index(repo: string, head: string): Promise<GitResult<string>>
  commit(
    repo: string,
    message: string,
    index: { branch: string; head: string; stamp: string },
    allowed: () => Promise<boolean>
  ): Promise<GitResult<string>>
  /** Merge und Rebase: `exit`, wenn `git` anhielt (Konflikt), sonst die Ausgabe. */
  merge(repo: string, hash: string): Promise<GitResult<string>>
  rebase(repo: string, hash: string): Promise<GitResult<string>>
  /** Ob die Basis den Branch enthält: `true` bei Exit 0, `false` bei Exit 1. */
  isMerged(repo: string, branch: string, base: string): Promise<GitResult<boolean>>
  /** Die seit der Abzweigung committeten Dateien; `unreadable`, wenn die Ausgabe nicht zu lesen ist. */
  changedFiles(
    repo: string,
    base: string,
    branch: string
  ): Promise<GitResult<CommittedFile[], GitReason | 'unreadable'>>
  /** Die Ausgabe von `git status --porcelain=v2` im Ordner. */
  status(folder: string): Promise<GitResult<string>>
  /** Die Ausgabe von `git worktree list --porcelain`. */
  listWorktrees(repo: string): Promise<GitResult<string>>
  /** Die ignorierten Dateien im Ordner, wie `git ls-files --others --ignored` sie nennt. */
  listIgnored(folder: string): Promise<GitResult<string>>
}

/** Was die Inbox von Git liest (ADR 0020): die verfolgten Dateien der Inbox und die Worktrees des Repos. */
export interface GitInbox {
  trackedInbox(repo: string): Promise<GitResult<string>>
  listWorktrees(repo: string): Promise<GitResult<string>>
}

export interface Git {
  worktrees: GitWorktrees
  checkout: GitCheckout
  review: GitReview
  workflow: GitWorkflow
  /** Wer in welchen Ordner der Umgebung schreibt (ADR 0024): `claim` und `claimWriter`. */
  nativeFolders: NativeFolders
  inbox: GitInbox
}
