/**
 * Alle Routen der App an einer Stelle. Je Bereich prüft `router.area` beim Übersetzen, dass jeder Eintrag einen
 * Handler hat; dass jeder Bereich hier aufgerufen wird, prüft der Test `coverage.test.ts`.
 */
import { pathPlatformFor } from '../../../shared/path-containment'
import type { AppFiles, SystemHost } from '../../host'
import type { AutopilotQuestions, InboxDelivery, InboxReadModel, InboxThreadWriter } from '../../agent-inbox'
import type { CanvasWatch, ExplorerWatch, FileSearch, PreviewWatch } from '../../explorer'
import type { BranchWatch, GitCheckoutWatch, SetupApprovals, WorktreePreparation, Worktrees } from '../../git'
import type { ClaudeReady, ClaudeStatusKeeper } from '../../claude-check'
import type { AppLanguage } from '../../i18n'
import type { EnvironmentOpener } from '../../environment'
import type { AppData } from '../../ports/app-data'
import type { ClaudeCli } from '../../ports/claude-cli'
import type { ClaudeData } from '../../ports/claude-data'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { FileWatcher } from '../../ports/file-watcher'
import type { GitCli } from '../../ports/git-cli'
import type { GitFiles } from '../../ports/git-files'
import type { HostPlatform } from '../../ports/host-platform'
import type { MenuHost } from '../../ports/menu-host'
import type { FolderLog, StartReporter } from '../../diagnostics'
import type { PtyPort } from '../../ports/pty'
import type { WindowRegistry } from '../../ports/window-registry'
import type { NativeSessions, Sessions } from '../../sessions'
import type { Settings } from '../../settings'
import type { Board } from '../../workflow'
import type { LayoutStore, Leave, WorkspaceLibraryStore } from '../../windows'
import type { Quit } from '../../quit'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { WindowScopes } from '../../page/window-scope'
import type { Terminals } from '../../terminal'
import { routeApp, type AppWindowShell } from './app'
import { routeCanvas } from './canvas'
import { routeClipboard } from './clipboard'
import { disposeAll } from '../../lifecycle'
import { routeEnvironments } from './environments'
import { routeExplorer } from './explorer'
import { routeGit } from './git'
import { routeInbox } from './inbox'
import { routeNative } from './native'
import { routeNewSession, type NewSessionRouteDependencies } from './new-session'
import { routePreview } from './preview'
import { routeSearch } from './search'
import { routeSessions, type SessionsDependencies } from './sessions'
import { routeSettings } from './settings'
import { routeSetup } from './setup'
import { routeShell } from './shell'
import { routeTerminal } from './terminal'
import { routeWorkflow } from './workflow'

/** Was der Zusammenbau den Routen gibt (`app/compose.ts`); jede Route nimmt sich ihren Teil. */
export interface RouteDependencies {
  platform: HostPlatform
  cli: ClaudeCli
  claudeStatus: Pick<ClaudeStatusKeeper, 'status' | 'recheck'>
  data: ClaudeData
  sessionIdOf: NewSessionRouteDependencies['sessionIdOf']
  pty: PtyPort
  /** Die Terminals und der Zugang zu den Sessions (sessions/48). */
  terminals: Terminals
  sessions: Omit<SessionsDependencies, 'list' | 'registry' | 'terminals' | 'menus' | 'scopes' | 'log' | 'quit'>
  windows: AppWindowShell
  gitFiles: GitFiles
  /** `git` für den Zustand des Checkouts (ADR 0017). */
  gitCli: GitCli
  /** Die Worktrees der Umgebungen (worktree-management/08). */
  worktrees: Pick<
    Worktrees,
    | 'show'
    | 'rootsOf'
    | 'reserveShellFolder'
    | 'reserveWorktreeShell'
    | 'create'
    | 'form'
    | 'agentWorktreeOf'
    | 'locationFolderOf'
    | 'details'
    | 'fileIn'
    | 'fileForPreview'
    | 'cleanUpPreview'
    | 'cleanUp'
    | 'removeWorktree'
    | 'deleteKeptBranch'
    | 'discardIncomplete'
    | 'noteUsed'
    | 'removeEntriesPreview'
    | 'removeEntries'
    | 'markPrepared'
    | 'isPrepared'
  > &
    Pick<WorktreePreparation, 'prepare' | 'expectsSetup'>
  /** Die Zustimmungen zur Vorbereitung je Ordner (Q34), zum Sehen und Entziehen (worktree-management/19). */
  setupApprovals: Pick<SetupApprovals, 'commandsOf' | 'revoke'>
  files: EnvironmentFiles
  /** Der Wächter der App (Port `FileWatcher`, technik/167). */
  watcher: FileWatcher
  /** Das Board: Gedächtnis des Lesens, Warteschlange und Wächter der Fenster (technik/170). */
  board: Board
  inbox: InboxReadModel
  inboxDelivery: InboxDelivery
  inboxWriter: InboxThreadWriter
  autopilotInbox?: AutopilotQuestions | undefined
  /** Die Rückfragen mit ihrem Zustand (technik/170). */
  leave: Leave
  quit: Quit
  registry: WindowRegistry
  /** Die Bereiche der Fenster, einmal im Zusammenbau gebaut (technik/156). */
  scopes: WindowScopes
  /** Was ein Fenster höchstens einmal hat, je Zusammenbau eigens gebaut (technik/177). */
  explorers: ExplorerWatch
  previews: PreviewWatch
  canvases: CanvasWatch
  searches: FileSearch
  branches: BranchWatch
  checkouts: GitCheckoutWatch
  system: SystemHost
  /** Kontextmenüs (Port `MenuHost`, technik/169). */
  menus: MenuHost
  appData: AppData
  appFiles: AppFiles
  nativeSessions: NativeSessions
  list: Sessions
  opener: EnvironmentOpener
  language: AppLanguage
  claudeReady: ClaudeReady
  /** Die Einstellungen der App (app-rahmen/50). */
  settings: Settings
  /** Die Anordnung der Felder je Umgebung (app-rahmen/43). */
  layouts: LayoutStore
  workspaceLibrary: WorkspaceLibraryStore
  /** Das Protokoll des Prozesses (technik/147). */
  log: FolderLog
  /** Die Zeile `start` im Protokoll (technik/151). */
  startReport: StartReporter
}

/** Meldet alle Routen an. Der Abbau meldet sie wieder ab (technik/123). */
export function routeAll(router: AppRouter, parts: RouteDependencies): Disposable {
  const {
    platform,
    cli,
    claudeStatus,
    data,
    sessionIdOf,
    pty,
    terminals,
    sessions,
    gitFiles,
    gitCli,
    files,
    watcher,
    registry,
    system,
    appData,
    appFiles,
    list,
    log,
    scopes
  } = parts
  const { scopeOf } = scopes
  const host = platform.id
  return disposeAll(
    [
      routeApp(router, { ...parts, claude: claudeStatus, shell: system.shell }),
      routeClipboard(router, system.clipboard, registry, log),
      routeEnvironments(router, parts.opener, log),
      routeNative(router, parts.nativeSessions, registry, scopeOf),
      routeNewSession(router, {
        platform,
        cli,
        data,
        files,
        sessionIdOf,
        pty,
        terminals,
        appData,
        registry,
        log,
        worktrees: parts.worktrees
      }),
      routeExplorer(router, {
        host,
        files,
        watcher,
        registry,
        system,
        menus: parts.menus,
        claudeReady: parts.claudeReady.ready,
        scopeOf,
        explorers: parts.explorers,
        log
      }),
      routeGit(router, gitFiles, gitCli, registry, scopeOf, parts.branches, parts.checkouts, {
        worktrees: parts.worktrees,
        platform: pathPlatformFor(host),
        shell: system.shell,
        sessions: list,
        terminals,
        stop: sessions.stop,
        approvals: parts.setupApprovals,
        previews: parts.previews
      }),
      routePreview(router, {
        host,
        files,
        registry,
        system,
        scopeOf,
        previews: parts.previews,
        log
      }),
      routeCanvas(router, files, registry, scopeOf, log, parts.canvases),
      routeSearch(router, files, registry, scopeOf, log, parts.searches),
      routeInbox(
        router,
        parts.inbox,
        registry,
        scopeOf,
        parts.inboxDelivery,
        parts.files,
        parts.appData,
        parts.inboxWriter,
        (id) => parts.list.sessionHistory(id),
        parts.autopilotInbox
      ),
      routeWorkflow(router, {
        files,
        board: parts.board,
        appData,
        appFiles,
        registry,
        shell: system.shell,
        previews: parts.previews,
        scopeOf,
        log
      }),
      routeSetup(router, { files, settings: parts.settings, appFiles, registry, log }),
      routeSettings(router, parts.settings),
      routeTerminal(router, { data, sessions: list, registry, terminals, scopes, log, pty }),
      routeShell(router, {
        platform,
        terminals,
        registry,
        files,
        scopeOf,
        worktrees: parts.worktrees,
        pathPlatform: pathPlatformFor(host)
      }),
      routeSessions(router, {
        ...sessions,
        quit: parts.quit,
        list,
        registry,
        terminals,
        menus: parts.menus,
        scopes,
        log
      })
    ],
    log
  )
}
