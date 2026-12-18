import type { NativeExtensions } from '../../ports/native-extensions'
/**
 * Alle Routen der App an einer Stelle. Je Bereich prüft `router.area` beim Übersetzen, dass jeder Eintrag einen
 * Handler hat; dass jeder Bereich hier aufgerufen wird, prüft der Test `coverage.test.ts`.
 */
import { pathPlatformFor } from '../../../shared/path-containment'
import type { AppFiles, SystemHost } from '../../host'
import type { BrowserStudio } from '../../browser'
import type { CheckApprovals, StudioTool } from '../../studio'
import type {
  AutopilotQuestions,
  InboxCoordinator,
  InboxBackground,
  InboxDelivery,
  InboxReadModel,
  InboxThreadWriter
} from '../../agent-inbox'
import type { CanvasWatch, ExplorerWatch, FileSearch, PreviewWatch, TextSearches } from '../../explorer'
import type { BranchWatch, GitCheckoutWatch, SetupApprovals, WorktreePreparation, Worktrees } from '../../git'
import type { ClaudeReady, ClaudeStatusKeeper, ProviderStatusKeeper } from '../../claude-check'
import type { AppLanguage } from '../../i18n'
import type { EnvironmentOpener } from '../../environment'
import type { WorkflowCipher } from '../../ports/workflow-cipher'
import type { ImageNetwork } from '../../ports/image-network'
import type { AppData } from '../../ports/app-data'
import type { ClaudeCli } from '../../ports/claude-cli'
import type { ClaudeData } from '../../ports/claude-data'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { FileWatcher } from '../../ports/file-watcher'
import type { GitCli } from '../../ports/git-cli'
import type { GitFiles } from '../../ports/git-files'
import type { HostPlatform } from '../../ports/host-platform'
import type { AppCommands, MenuHost } from '../../ports/menu-host'
import type { FolderLog, StartReporter } from '../../diagnostics'
import type { PtyPort } from '../../ports/pty'
import type { WindowRegistry } from '../../ports/window-registry'
import type { NativeSessions, Sessions } from '../../sessions'
import type { Settings } from '../../settings'
import type { Board } from '../../workflow'
import type { Autopilot } from '../../autopilot'
import type { LayoutStore, Leave, WorkspaceLibraryStore } from '../../windows'
import type { Quit } from '../../quit'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { ImageResources } from '../../page/image-resources'
import type { WindowScopes } from '../../page/window-scope'
import type { Terminals } from '../../terminal'
import { routeApp, type AppWindowShell } from './app'
import type { AgentProvider } from '../../ports/agent-provider'
import { routeWorkflowAssistant } from './workflow-assistant'
import { routeInterviews } from './interviews'
import { routeIdeation } from './ideation'
import { routeAutopilot } from './autopilot'
import { routeCanvas } from './canvas'
import { routeClipboard } from './clipboard'
import { disposeAll } from '../../lifecycle'
import { routeEnvironments } from './environments'
import { routeExplorer } from './explorer'
import { routeGit, type WorktreeRouteParts } from './git'
import { routeGitBarAreas } from './git-bar-routes'
import { routeInbox } from './inbox'
import { routeInboxExchange } from './inbox-exchange'
import { routeInboxArtifacts } from './inbox-artifacts'
import { routeInboxJobs } from './inbox-jobs'
import { routeInboxAccess } from './inbox-access'
import type { InboxAccess } from '../../agent-inbox'
import { routeNewSession, type NewSessionRouteDependencies } from './new-session'
import { gitWriterAuthorization } from './git-writer'
import { chatTerminal } from './handoff-terminal'
import { routeNative } from './native'
import type { ChatPreview } from '../../browser'
import { routeBrowser } from './browser'
import { scheduledChecks } from './native-automation'
import { routePreview } from './preview'
import { routeProviders } from './providers'
import type { ProviderRegistry, ProviderPolicy, ProviderPreferencesPort } from '../../providers'
import { routeRecent } from './recent'
import { routeMonitor } from './monitor'
import type { SystemMonitor } from '../../system-monitor'
import { routeSearch } from './search'
import { routeSessions, type SessionsDependencies } from './sessions'
import { routeSettings } from './settings'
import { routeSetup } from './setup'
import { routeShell } from './shell'
import { routePersonas } from './personas'
import { routeResearchPool } from './research-pool'
import { routeStudio } from './studio'
import { routeStudioNotes } from './studio-notes'
import { routeStudioHandoffs } from './studio-handoffs'
import { routeStudioCheck } from './studio-check'
import { routeTerminal } from './terminal'
import { routeWorkflow, type WorkflowParts } from './workflow'
import { routeWorkflowRuns, type RunActors } from './workflow-runs'
import { routeWorkflows } from './workflows'

/** Was der Zusammenbau den Routen gibt (`app/compose.ts`); jede Route nimmt sich ihren Teil. */
export interface RouteDependencies {
  extensions?: NativeExtensions | undefined
  preview: ChatPreview
  workflowActors?: RunActors | undefined
  workflowCipher?: WorkflowCipher | undefined
  platform: HostPlatform
  cli: ClaudeCli
  directTerminalFor?: NewSessionRouteDependencies['directTerminalFor']
  claudeStatus: Pick<ClaudeStatusKeeper, 'status' | 'recheck'>
  providersStatus: Pick<ProviderStatusKeeper, 'status' | 'recheck'>
  data: ClaudeData
  sessionIdOf: NewSessionRouteDependencies['sessionIdOf']
  pty: PtyPort
  /** Die Terminals und der Zugang zu den Sessions (sessions/48). */
  terminals: Terminals
  sessions: Omit<SessionsDependencies, 'list' | 'registry' | 'terminals' | 'menus' | 'scopes' | 'log' | 'quit'>
  windows: AppWindowShell
  /** Befehle des App-Menüs aus der Suche (suche/02). */
  commands: AppCommands
  imageNetwork: ImageNetwork
  gitFiles: GitFiles
  /** `git` für den Zustand des Checkouts (ADR 0017). */
  gitCli: GitCli
  /** Die Worktrees der Umgebungen (worktree-management/08). */
  worktrees: WorktreeRouteParts['worktrees'] &
    Pick<
      Worktrees,
      | 'reserveShellFolder'
      | 'reserveWorktreeShell'
      | 'create'
      | 'form'
      | 'locationFolderOf'
      | 'noteUsed'
      | 'ticketWorktree'
      | 'viewsOf'
    > &
    Pick<WorktreePreparation, 'expectsSetup'>
  /** Die Zustimmungen zur Vorbereitung je Ordner (Q34), zum Sehen und Entziehen (worktree-management/19). */
  setupApprovals: Pick<SetupApprovals, 'commandsOf' | 'revoke'>
  files: EnvironmentFiles
  /** Der Wächter der App (Port `FileWatcher`, architecture/91). */
  watcher: FileWatcher
  /** Das Board: Gedächtnis des Lesens, Warteschlange und Wächter der Fenster (architecture/94). */
  board: Board
  automaticReview?: WorkflowParts['automaticReview']
  inbox: InboxReadModel
  inboxBackground?: InboxBackground
  inboxCoordinator?: InboxCoordinator | undefined
  inboxDelivery: InboxDelivery
  inboxWriter: InboxThreadWriter
  autopilotInbox?: AutopilotQuestions | undefined
  /** Die Rückfragen mit ihrem Zustand (architecture/94). */
  leave: Leave
  quit: Quit
  registry: WindowRegistry
  /** Die Bereiche der Fenster, einmal im Zusammenbau gebaut (architecture/84). */
  scopes: WindowScopes
  /** Was ein Fenster höchstens einmal hat, je Zusammenbau eigens gebaut (architecture/99). */
  explorers: ExplorerWatch
  previews: PreviewWatch
  images: ImageResources
  canvases: CanvasWatch
  searches: FileSearch
  /** Die Textsuche je Fenster (suche/06). */
  texts: TextSearches
  assistantProvider?: AgentProvider
  branches: BranchWatch
  checkouts: GitCheckoutWatch
  system: SystemHost
  /** Kontextmenüs (Port `MenuHost`, architecture/93). */
  menus: MenuHost
  appData: AppData
  inboxAccess: InboxAccess | undefined
  appFiles: AppFiles
  nativeSessions: NativeSessions
  providers: ProviderRegistry
  policy: ProviderPolicy
  ownership: import('../../providers').SessionOwnership
  preferences: ProviderPreferencesPort
  list: Sessions
  opener: EnvironmentOpener
  language: AppLanguage
  claudeReady: ClaudeReady
  /** Die Einstellungen der App (app-rahmen/50). */
  settings: Settings
  /** Die Anordnung der Felder je Umgebung (app-rahmen/43). */
  layouts: LayoutStore
  workspaceLibrary: WorkspaceLibraryStore
  /** Das Protokoll des Prozesses (architecture/80). */
  log: FolderLog
  /** Die Zeile `start` im Protokoll (performance/03). */
  startReport: StartReporter
  /** Der Tray der App (app-rahmen/81). */
  tray: { available(): boolean }
  /** Die Wächter des Autopilots je Ordner (always-on-agents/04). */
  autopilot: Autopilot
  /** Die Browser-Tabs des Studios (design-studio/09). */
  browser: BrowserStudio
  /** Das Studio-Werkzeug `report_result` (design-studio/24) mit den Prüftab-Freigaben (design-studio/20). */
  studioTool: StudioTool & { checks: Pick<CheckApprovals, 'state' | 'approve' | 'revoke'> }
  /** Der Systemmonitor: misst je Fenster, solange seine Seite sichtbar ist (systemmonitor/01). */
  systemMonitor: SystemMonitor
}

function setupPolicy(parts: Pick<RouteDependencies, 'providers' | 'policy'>) {
  const trusted = (root: string, folder: string) => parts.policy.setup(root) && parts.policy.setup(folder)
  const registered = (id: string) => !!parts.providers.resolve(id)?.native
  return (root: string, folder: string, instanceId?: string) => {
    if (!trusted(root, folder)) return false
    if (instanceId === undefined) return true
    if (!registered(instanceId)) return false
    return parts.policy.allows(root, { instanceId, kind: 'native', preview: true }, folder)
  }
}

/** Meldet alle Routen an. Der Abbau meldet sie wieder ab (architecture/64). */
export function routeAll(router: AppRouter, parts: RouteDependencies): Disposable {
  const { platform, claudeStatus, data, pty, terminals, sessions } = parts
  const { gitFiles, gitCli, files, watcher, registry, system, appData, appFiles, list, log, scopes } = parts
  const { scopeOf } = scopes
  const studioFiles = { files, watcher, appData, registry, log }
  const setupAllowed = setupPolicy(parts)
  const checkout = { nativeSessions: parts.nativeSessions }
  const newSessionParts: NewSessionRouteDependencies = {
    ...parts,
    holdBackground: list?.holdBackground,
    chatAllowed: setupAllowed,
    terminalAllowed: parts.policy?.terminal
  }
  const shellParts = {
    platform,
    terminals,
    registry,
    files,
    scopeOf,
    worktrees: parts.worktrees,
    direct: { ...parts, ...checkout },
    pathPlatform: pathPlatformFor(platform.id)
  }
  const jobs = scheduledChecks(parts)
  const lease: Terminals['withBackgroundLease'] = (id, work) => terminals.withBackgroundLease(id, work)
  const assistants = { provider: parts.assistantProvider, registry, files, dialog: system.dialog, scopeOf, lease }
  const runRoutes = routeWorkflowRuns(router, parts)
  return disposeAll(
    [
      routeApp(router, { ...parts, claude: claudeStatus, shell: system.shell }),
      routeInboxAccess(router, parts),
      routeInboxArtifacts(router, parts),
      routeInboxExchange(router, parts),
      routeInboxJobs(router, parts),
      routeClipboard(router, system.clipboard, registry, log),
      routeEnvironments(router, parts.opener, log, registry, scopeOf),
      jobs,
      routeNative(
        router,
        parts.nativeSessions,
        registry,
        scopeOf,
        chatTerminal(newSessionParts, shellParts),
        jobs,
        parts.preview,
        parts.extensions
      ),
      routeProviders(
        router,
        parts.providers,
        registry,
        scopeOf,
        parts.policy,
        parts.preferences,
        system.dialog,
        list?.invalidateSessionMetadata
      ),
      routeNewSession(router, { ...newSessionParts, checkout }),
      routeExplorer(router, {
        host: platform.id,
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
        appData,
        worktrees: parts.worktrees,
        platform: pathPlatformFor(platform.id),
        shell: system.shell,
        sessions: list,
        terminals,
        stop: sessions.stop,
        approvals: parts.setupApprovals,
        setupAllowed,
        previews: parts.previews
      }),
      ...routeGitBarAreas(router, {
        authorize: gitWriterAuthorization(parts.nativeSessions, system.dialog, gitCli),
        gitCli,
        gitFiles,
        pty,
        platform,
        pathPlatform: pathPlatformFor(platform.id),
        registry,
        scopeOf,
        checkouts: parts.checkouts,
        sessions: list
      }),
      routePreview(router, {
        imageNetwork: parts.imageNetwork,
        settings: parts.settings,
        appData,
        host: platform.id,
        files,
        registry,
        system,
        scopeOf,
        previews: parts.previews,
        log
      }),
      routeWorkflowAssistant(router, assistants),
      routeInterviews(router, assistants, appData),
      routeIdeation(router, assistants),
      routePersonas(router, files, registry, appData),
      routeResearchPool(router, appData, registry),
      routeCanvas(router, files, registry, scopeOf, log, parts.canvases),
      routeSearch(router, files, registry, scopeOf, log, parts.searches, parts.texts),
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
        parts.autopilotInbox,
        parts.inboxCoordinator,
        parts.inboxAccess,
        parts.inboxBackground
      ),
      runRoutes,
      routeWorkflows(router, files, registry),
      routeWorkflow(router, {
        returnSources: {
          git: gitCli,
          trees: parts.worktrees,
          sessions: (root) => list.environmentSessions(root),
          inbox: parts.inbox
        },
        reviewBusy: runRoutes.reviewBusy,
        automaticReview: parts.automaticReview,
        inboxCoordinator: parts.inboxCoordinator,
        files,
        board: parts.board,
        images: parts.images,
        appData,
        appFiles,
        registry,
        shell: system.shell,
        previews: parts.previews,
        scopeOf,
        log
      }),
      routeSetup(router, {
        files,
        settings: parts.settings,
        appFiles,
        registry,
        log,
        setupAllowed: parts.policy?.setup
      }),
      routeSettings(router, parts.settings),
      routeRecent(router, appData, files, registry, log),
      routeAutopilot(router, parts.autopilot, registry),
      routeMonitor(router, parts.systemMonitor),
      routeTerminal(router, {
        data,
        sessions: list,
        registry,
        terminals,
        scopes,
        log,
        pty,
        terminalAllowed: parts.policy?.attach
      }),
      routeShell(router, shellParts),
      routeSessions(router, {
        ...sessions,
        checkout,
        resume: { ...sessions?.resume, terminalAllowed: parts.policy?.terminal, holdBackground: list?.holdBackground },
        quit: parts.quit,
        list,
        registry,
        terminals,
        menus: parts.menus,
        scopes,
        log
      }),
      routeBrowser(router, parts.browser, registry),
      routeStudio(router, {
        ...studioFiles,
        scopeOf,
        sessionsOf: (environment, options) => list.environmentSessions(environment, options)
      }),
      routeStudioNotes(router, { files, watcher, registry, scopeOf, log, captures: parts.browser }),
      routeStudioHandoffs(router, {
        ...studioFiles,
        sessions: list,
        terminals,
        platform: pathPlatformFor(platform.id),
        tool: parts.studioTool
      }),
      routeStudioCheck(router, () => parts.studioTool.checks, registry)
    ],
    log
  )
}
