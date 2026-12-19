import type { NativeExtensions } from '../../ports/native-extensions'
/**
 * Alle Routen der App an einer Stelle. Je Bereich prüft `router.area` beim Übersetzen, dass jeder Eintrag einen
 * Handler hat; dass jeder Bereich hier aufgerufen wird, prüft der Test `coverage.test.ts`.
 */
import { pathPlatformFor } from '../../../shared/path-containment'
import type { AppFiles, SystemHost } from '../../host'
import type { BrowserStudio, ChatPreview } from '../../browser'
import { createAssignmentChanges, createHandoffsPending, type CheckApprovals, type StudioTool } from '../../studio'
import type { ExplorerWatch, FileSearch, PreviewWatch, TextSearches } from '../../explorer'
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
import type { ConnectionScopes } from '../../page/connection-scope'
import type { Terminals } from '../../terminal'
import { routeApp, type AppWindowShell } from './app'
import type { AgentProvider } from '../../ports/agent-provider'
import { routeWorkflowAssistant } from './workflow-assistant'
import { routeInterviews } from './interviews'
import { routeIdeation } from './ideation'
import { routeAutopilot } from './autopilot'
import { routeClipboard } from './clipboard'
import { disposeAll } from '../../lifecycle'
import { mainPlugins, type PluginPorts } from '../plugins'
import type { PluginContributions } from '../plugins/contributions'
import type { ExtensionTools } from '../plugins/extension-tools'
import { switchMainPlugins } from '../plugins/switch'
import { createSwitchOff } from '../plugins/switch-off'
import { routeEnvironments } from './environments'
import { routeExplorer } from './explorer'
import { routeGit, type WorktreeRouteParts } from './git'
import { worktreeHoldChecks } from './worktree-holds'
import type { WorktreeManagementParts } from './worktrees'
import { routeGitBarAreas } from './git-bar-routes'
import { routeNewSession, type NewSessionRouteDependencies } from './new-session'
import { gitWriterAuthorization } from './git-writer'
import { chatTerminal } from './handoff-terminal'
import { routeNative } from './native'
import { routeBrowser } from './browser'
import { scheduledChecks } from './native-automation'
import { routePreview } from './preview'
import { routeProviders } from './providers'
import { routeOllama } from './ollama'
import type { ProviderRegistry, ProviderPolicy, ProviderPreferencesPort } from '../../providers'
import { routeRecent } from './recent'
import { routeSearch } from './search'
import { routeSessions, type SessionsDependencies } from './sessions'
import { routeSettings } from './settings'
import { routeMcpEndpoint } from './mcp-endpoint'
import { routeMcpProject } from './mcp-project'
import { routeSetup } from './setup'
import { routeShell } from './shell'
import { routePersonas } from './personas'
import { routeResearchPool } from './research-pool'
import { routeStudio } from './studio'
import { routeStudioNotes } from './studio-notes'
import { routeStudioHandoffs } from './studio-handoffs'
import { routeStudioCheck } from './studio-check'
import { routeStudioDesignSystems } from './studio-design-systems'
import { routeTerminal } from './terminal'
import { routeWorkflow, type WorkflowParts } from './workflow'
import { routeWorkflowRuns, type RunActors } from './workflow-runs'
import { routeWorkflows } from './workflows'
import { routeWorkflowImport, type ImportSources } from './workflow-import'
import { setupPolicy } from './setup-policy'
import { routeEvents } from './events'
import { extensionEventsOf, routeExtensionEvents } from './extension-events'
import { routeExtensionApi } from './extension-api'
import { routeExtensionDevelopment } from './extension-development'
import { extensionApiParts } from './extension-api-parts'
import { routeUserExtensions, type HostRoutes } from './user-extensions'
import { routeExtensionHost } from './extension-host'
import type { UserExtensions } from '../plugins/user-extensions'
import type { LiveEvents, OwnEventSink } from '../../page/event-sink'
import type { EventJournal } from '../../ports/event-journal'

/**
 * Was der Zusammenbau den Routen gibt (`app/compose.ts`); jede Route nimmt sich ihren Teil.
 * `ImportSources`: Quelle und Planer von „Anforderungen importieren“ (workflow-board/60).
 */
export interface RouteDependencies extends ImportSources {
  /** Die Abos der Ereignisse des Katalogs je Verbindung (erweiterungen/14). */
  liveEvents: Pick<LiveEvents, 'subscribe' | 'ack'>
  /** Das Journal der Ereignisse zum Nachlesen (erweiterungen/15). */
  eventJournal: Pick<EventJournal, 'since'>
  /** Der Sink für eigene Ereignisse der Erweiterungen (erweiterungen/16). */
  ownEvents: OwnEventSink
  /** Der Lader der Nutzer-Erweiterungen (erweiterungen/10), mit dem Entwicklermodus (erweiterungen/13). */
  userExtensions: Pick<
    UserExtensions,
    'list' | 'trust' | 'revokeTrust' | 'keyOf' | 'manifestOf' | 'readyManifests' | 'development'
  >
  /** Die Aufsicht über den Erweiterungs-Host-Prozess und der Neustart der App (erweiterungen/12). */
  extensionHost: HostRoutes & Parameters<typeof routeExtensionHost>[1]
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
  /** Die Worktrees der Umgebungen (worktree-management/08), auch für die Erweiterung Worktrees (erweiterungen/08). */
  worktrees: WorktreeRouteParts['worktrees'] &
    WorktreeManagementParts['worktrees'] &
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
  /** Die Rückfragen mit ihrem Zustand (architecture/94). */
  leave: Leave
  quit: Quit
  registry: WindowRegistry
  /** Die Bereiche der Fenster, einmal im Zusammenbau gebaut (architecture/84). */
  scopes: ConnectionScopes
  /** Was ein Fenster höchstens einmal hat, je Zusammenbau eigens gebaut (architecture/99). */
  explorers: ExplorerWatch
  previews: PreviewWatch
  images: ImageResources
  searches: FileSearch
  /** Die Textsuche je Fenster (suche/06). */
  texts: TextSearches
  assistantProvider?: AgentProvider
  /** Der Anbieter für Züge im Hintergrund, ohne Hülle der Richtlinie (Kern-Erweiterungen wie die Inbox). */
  agentProvider: AgentProvider
  branches: BranchWatch
  checkouts: GitCheckoutWatch
  system: SystemHost
  /** Kontextmenüs (Port `MenuHost`, architecture/93). */
  menus: MenuHost
  appData: AppData
  appFiles: AppFiles
  nativeSessions: NativeSessions
  providers: ProviderRegistry
  policy: ProviderPolicy
  ownership: import('../../providers').SessionOwnership
  preferences: ProviderPreferencesPort
  /** Zustand und Modelle von Ollama für die Einstellungen (ollama-integration/09); fehlt: „nicht installiert“. */
  ollama?: import('../../ports/ollama-api').OllamaProbe | undefined
  list: Sessions
  opener: EnvironmentOpener
  language: AppLanguage
  claudeReady: ClaudeReady
  /** Die Einstellungen der App (app-rahmen/50). */
  settings: Settings
  /** Der MCP-Endpunkt (mcp-server/03). */
  mcpEndpoint: Parameters<typeof routeMcpEndpoint>[1] & Pick<import('../../mcp-endpoint').McpEndpoint, 'mount'>
  /** Die Anordnung der Felder je Umgebung (app-rahmen/43). */
  layouts: LayoutStore
  workspaceLibrary: WorkspaceLibraryStore
  /** Das Protokoll des Prozesses (architecture/80). */
  log: FolderLog
  /** Die Zeile `start` im Protokoll (performance/03). */
  startReport: StartReporter
  /** Der Tray der App (app-rahmen/81); `refresh`, wenn sich ein Abschnitt einer Erweiterung ändert. */
  tray: { available(): boolean; refresh(): void }
  /** Die Wächter des Autopilots je Ordner (always-on-agents/04). */
  autopilot: Autopilot
  /** Die Browser-Tabs des Studios (design-studio/09). */
  browser: BrowserStudio
  /** Das Studio-Werkzeug `report_result` (design-studio/24) mit den Prüftab-Freigaben (design-studio/20). */
  studioTool: StudioTool & { checks: Pick<CheckApprovals, 'state' | 'approve' | 'revoke'> }
  /** Der Werkzeugsatz „extensions“ für Sessions, die eine Erweiterung bauen (erweiterungen/17). */
  extensionTools?: Pick<ExtensionTools, 'start'>
  /** Die Ports, die nur Erweiterungen brauchen (`AppParts.pluginPorts`, erweiterungen/05). */
  ports: PluginPorts
  /**
   * Der Behälter für die Beiträge der Erweiterungen zu Diensten des Kerns (erweiterungen/05), dazu die Zustellung
   * für den Workflow (erweiterungen/18).
   */
  contributions?: Pick<PluginContributions, 'add' | 'agentDelivery' | 'runningWorkOf' | 'reviewInbox' | 'ownSessions'>
}

/** Meldet alle Routen an. Der Abbau meldet sie wieder ab (architecture/64). */
export function routeAll(router: AppRouter, parts: RouteDependencies): Disposable {
  const { platform, claudeStatus, data, pty, terminals, sessions } = parts
  const { gitFiles, gitCli, files, watcher, registry, system, appData, appFiles, list, log, scopes } = parts
  const { scopeOf } = scopes
  const studioFiles = { files, watcher, appData, registry, log }
  const studioParts = {
    ...studioFiles,
    scopeOf,
    sessionsOf: (...args: Parameters<typeof list.environmentSessions>) => list.environmentSessions(...args),
    assignmentChanges: createAssignmentChanges(),
    handoffs: createHandoffsPending()
  }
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
  // Was Worktrees hält, mit einer laufenden Vorbereitung: für Git und die Erweiterung Worktrees (erweiterungen/08).
  const holds = worktreeHoldChecks({
    worktrees: parts.worktrees,
    files: gitFiles,
    platform: pathPlatformFor(platform.id),
    sessions: list,
    terminals,
    stop: sessions.stop
  })
  // Was die Kern-Erweiterungen aus dem Zusammenbau bekommen; fehlt eine, bleibt der Rest unberührt.
  const pluginParts = { ...parts, worktreeHeld: holds.held }
  // Der Katalog eigener Ereignisse der Erweiterungen: Senden und Nachlesen (erweiterungen/16).
  const extensionEvents = extensionEventsOf(parts, registry)
  // Vor dem Abschalten einer Kern-Erweiterung: Felder aller Fenster, dann ihre laufende Arbeit (erweiterungen/08).
  const switchOff = createSwitchOff({ ...parts, dialog: system.dialog })
  // Die Routen der Kern-Erweiterungen, je eine in ihrem Bereich (erweiterungen/03), mit dem Schalter der Liste (07).
  const plugins = switchMainPlugins(mainPlugins, router, pluginParts, log, {
    contributions: parts.contributions,
    settings: parts.settings
  })
  const lease: Terminals['withBackgroundLease'] = (id, work) => terminals.withBackgroundLease(id, work)
  const assistants = { provider: parts.assistantProvider, registry, files, dialog: system.dialog, scopeOf, lease }
  const runRoutes = routeWorkflowRuns(router, parts)
  return disposeAll(
    [
      plugins,
      routeApp(router, { ...parts, claude: claudeStatus, shell: system.shell, switchOff, plugins }),
      routeClipboard(router, system.clipboard, registry, log),
      routeEnvironments(router, parts.opener, log),
      routeEvents(router, parts.liveEvents, parts.eventJournal, extensionEvents),
      routeExtensionEvents(router, extensionEvents),
      // Die API v1 der Erweiterungen, für Fenster und Erweiterungs-Host (erweiterungen/09).
      routeExtensionApi(router, extensionApiParts(parts)),
      routeUserExtensions(router, parts.userExtensions, registry, parts.extensionHost),
      routeExtensionDevelopment(router, parts.userExtensions, registry, system.dialog),
      routeExtensionHost(router, parts.extensionHost),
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
      routeOllama(router, parts.ollama),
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
        holds,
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
      routeSearch(router, files, registry, scopeOf, log, parts.searches, parts.texts),
      runRoutes,
      routeWorkflows(router, files, registry),
      routeWorkflowImport(router, parts),
      routeWorkflow(router, {
        returnSources: {
          git: gitCli,
          trees: parts.worktrees,
          sessions: (root) => list.environmentSessions(root),
          // Die Inbox ist eine Erweiterung: Ihre Gespräche kommen aus dem Behälter, abgeschaltet keine (erweiterungen/18).
          inbox: { current: (root) => parts.contributions?.reviewInbox()?.current(root) }
        },
        reviewBusy: runRoutes.reviewBusy,
        automaticReview: parts.automaticReview,
        // Bei jeder Frage neu gelesen: Ohne Inbox gilt der Ordner des Fensters, wie ohne Koordinator.
        get inboxCoordinator() {
          return parts.contributions?.reviewInbox()
        },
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
      routeMcpEndpoint(router, parts.mcpEndpoint),
      routeMcpProject(router, { files, registry, port: () => parts.settings.get('mcpEndpointPort') }),
      routeRecent(router, appData, files, registry, log),
      routeAutopilot(router, parts.autopilot, registry),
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
      routeStudio(router, studioParts),
      routeStudioNotes(router, { files, watcher, registry, scopeOf, log, captures: parts.browser }),
      routeStudioDesignSystems(router, { ...studioParts, sessions: list, terminals, dialog: system.dialog }),
      routeStudioHandoffs(router, {
        ...studioParts,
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
