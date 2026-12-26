/**
 * Die Gruppe `worktrees` des Ports `Git` (`git.ts`, architecture/134): Auflisten, Beobachten, Anlegen, Vorbereiten,
 * Aufräumen, Ticket- und Agenten-Worktree. Umgesetzt in `src/main/git` (`createWorktrees`, `createWorktreePreparation`,
 * `createPrepareAgain`), zusammengesteckt in der Erweiterung Git (`src/main/ipc/plugins/git/service.ts`). Die
 * Ergebnisse sind die geschlossenen Mengen aus `src/shared/git/*`; was nur die Erweiterung Git selbst braucht (Blick
 * je Fenster, Diff einer Datei, Datei zum Öffnen), steht nicht hier.
 */
import type { SessionId } from '../../shared/brands'
import type { CleanUpReason, DeleteBranchReason, RemoveEntriesReason } from '../../shared/git/worktree-cleanup'
import type {
  WorktreeCommit,
  WorktreeCommitReason,
  WorktreeDetails,
  WorktreeDetailsReason
} from '../../shared/git/worktree-details'
import type { AgentWorktree } from '../../shared/git/worktree-agent'
import type { EndFree } from '../../shared/git/worktree-holds'
import type {
  NewWorktreeFailure,
  PrepareAgainAnswer,
  PrepareResult,
  TicketCopy
} from '../../shared/git/worktree-preparation'
import type { RemoveWorktreeReason } from '../../shared/git/worktree-remove'
import type { WorktreeForm, WorktreeRequest } from '../../shared/new-session'
import type { Session } from '../../shared/session'
import type { ViewWithChanges } from '../../shared/workflow/worktree-tickets'
import type { Disposable } from './disposable'

/**
 * Was einen Worktree hält (worktree-management/18, 22): die Sessions der Umgebung, was die Terminals gerade starten
 * oder fortsetzen, die Startordner offener Shells, und wie Minimap eine freie Session beendet (`EndFree`).
 */
export interface WorktreeActivity {
  sessions: {
    environmentSessions(
      environmentPath: string,
      options: { fresh: boolean }
    ): Promise<readonly Pick<Session, 'id' | 'worktree' | 'location' | 'status'>[]>
  }
  terminals: {
    isStartingIn(folder: string): boolean
    isResuming(sessionId: string): boolean
    shellFolders(): readonly string[]
  }
  end(sessionId: SessionId): Promise<EndFree>
}

/** Wohin die Vorbereitung eines neuen Worktrees berichtet (worktree-management/06, 19, 25). */
interface PrepareReport {
  /** Bindung an Fenster, Zielordner und aktuelle Ausführungsrichtlinie. */
  permitted?: ((folder: string) => boolean) | undefined
  phase(step: 'copying' | 'setup'): void
  output(text: string): void
  nothing?: (() => void) | undefined
  signal?: AbortSignal | undefined
  approved?: readonly string[] | undefined
}

/** Wohin „Vorbereiten“ an einem vorhandenen Worktree berichtet (worktree-management/20). */
interface PrepareAgainReport {
  permitted?: ((folder: string) => boolean) | undefined
  branch?: string | undefined
  phase(step: 'copying' | 'setup'): void
  approved?: readonly string[] | undefined
  signal?: AbortSignal | undefined
}

/** „Vorbereiten“ an einem Worktree, dessen Vorbereitung nicht bis zum Ende lief (worktree-management/20). */
export interface PrepareAgain {
  isPreparing(path: string): boolean
  /** Hält eine Session, auch eine freie, ein Start oder ein Terminal den Worktree? Frisch gelesen. */
  held(environmentPath: string, path: string, activity: WorktreeActivity): Promise<boolean>
  run(
    environmentPath: string,
    path: string,
    activity: WorktreeActivity,
    report: PrepareAgainReport
  ): Promise<PrepareAgainAnswer>
}

/** Ein neuer Worktree für eine Session (worktree-management/04), oder warum nicht. */
export type NewWorktreeResult = { path: string; branch: string; base: string; ticket?: TicketCopy } | NewWorktreeFailure

/**
 * Was ein neuer Worktree braucht. `pullRequestBranch` gibt den Namen des Branches vor; mit `existingBranch` gibt es ihn
 * schon, und der Worktree checkt ihn aus, statt ihn anzulegen (workflows/74).
 */
export type NewWorktreeRequest = Extract<WorktreeRequest, { kind: 'new' }> & {
  packageTitle?: string
  pullRequestBranch?: string
  existingBranch?: boolean | undefined
}

type Failed<R extends string> = { ok: false; reason: R; gitMessage?: string }
type Details = ({ ok: true } & WorktreeDetails) | { ok: false; reason: WorktreeDetailsReason }

/** Der Worktree eines Tickets aus einem frischen `git worktree list` (always-on-agents/03), oder warum nicht. */
type TicketWorktree = string | { reason: 'worktree-missing' | 'git-unavailable' } | undefined

/** Wofür ein Worktree entsteht. `fromMain`: Er beginnt beim Hauptbranch statt beim Stand des Hauptordners. */
export interface WorktreeSubject {
  ticket?: string | undefined
  feature?: string | undefined
  fromMain?: boolean | undefined
}

export interface GitWorktrees {
  /** Die Ordner der Worktrees der Umgebung, solange ein Fenster sie beobachtet, dazu gerade angelegte. */
  rootsOf(environmentPath: string): readonly string[]
  /** Die entfernten Worktrees der Umgebung: Ihre Sessions gehören weiter zu ihr. */
  removedOf(environmentPath: string): string[]
  previousWriter?: ((path: string) => Promise<boolean>) | undefined
  reserveShellFolder(cwd: string): Disposable | undefined
  reserveWorktreeShell(path: string): Promise<Disposable | undefined>
  linkedFolders(root: string): Promise<string[]>
  /** Die Arbeitsordner der Sessions der Umgebung haben sich geändert: Die Beobachter sehen gleich nach. */
  sessionsChanged(environmentPath: string): void
  noteUsed(environmentPath: string, path: string): void
  /** Die zuletzt gemeldeten Worktrees je Umgebung, für Board und Autopilot. */
  viewsOf(environmentPath: string): readonly ViewWithChanges[]
  hasViews(environmentPath: string): boolean
  onViewsChanged(listener: (environmentPath: string) => void): Disposable
  create(
    environmentPath: string,
    request: NewWorktreeRequest,
    signal?: AbortSignal,
    origin?: 'autopilot'
  ): Promise<NewWorktreeResult>
  /** Ein Worktree, den `git worktree list` nennt, gilt sofort als Ordner der Umgebung (workflows/74). */
  adopt(environmentPath: string, path: string): void
  locationFolderOf(environmentPath: string): string | undefined
  form(environmentPath: string, subject: WorktreeSubject): Promise<WorktreeForm>
  agentWorktreeOf(environmentPath: string, worktreePath: string): Promise<AgentWorktree>
  ticketWorktree(environmentPath: string, ticket: string): Promise<TicketWorktree>
  details(environmentPath: string, path: string | null): Promise<Details>
  commitContent(
    environmentPath: string,
    worktree: string,
    hash: string
  ): Promise<({ ok: true } & WorktreeCommit) | { ok: false; reason: WorktreeCommitReason }>
  cleanUpPreview(
    environmentPath: string,
    path: string
  ): Promise<
    | { ok: true; path: string; branch: string | null; ignored: string[]; untracked: string[] }
    | { ok: false; reason: 'unknown' | 'git' }
  >
  cleanUpAutomatic(
    root: string,
    path: string,
    expected: { branch: string; head: string },
    activity: WorktreeActivity
  ): Promise<boolean>
  cleanUp(
    environmentPath: string,
    path: string,
    activity: WorktreeActivity,
    confirmed?: readonly SessionId[]
  ): Promise<{ ok: true } | Failed<CleanUpReason>>
  removeWorktree(
    environmentPath: string,
    path: string,
    activity: WorktreeActivity,
    confirmed?: readonly SessionId[]
  ): Promise<{ ok: true } | Failed<RemoveWorktreeReason | 'running'>>
  deleteKeptBranch(environmentPath: string, branch: string): Promise<{ ok: true } | Failed<DeleteBranchReason>>
  removeEntriesPreview(
    environmentPath: string
  ): Promise<
    { ok: true; entries: { path: string; branch: string | null }[] } | { ok: false; reason: RemoveEntriesReason }
  >
  removeEntries(
    environmentPath: string,
    confirmed: readonly string[]
  ): Promise<{ ok: true } | { ok: false; reason: RemoveEntriesReason }>
  markPrepared(environmentPath: string, worktreePath: string, prepared: boolean): void
  isPrepared(environmentPath: string, worktreePath: string): boolean
  /** Die Vorbereitung eines neuen Worktrees: Dateien nach `.worktreeinclude`, dann Befehle nach Zustimmung (Q34). */
  prepare(
    environmentPath: string,
    worktreePath: string,
    worktree: AgentWorktree,
    report: PrepareReport
  ): Promise<PrepareResult>
  expectsSetup(environmentPath: string): Promise<boolean>
  /** Fehlt einem neuen Worktree sicher die Zustimmung zu seinen Befehlen? Nur für einen Hauptordner ohne offene Änderungen. */
  needsApproval(environmentPath: string): Promise<boolean>
  prepareAgain: PrepareAgain
}
