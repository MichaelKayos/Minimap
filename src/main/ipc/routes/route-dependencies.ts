import type { AssistantRuntime } from '../../workflows'
import type { InventoryRoutes } from '../../page/runtime-inventory'
/**
 * Was der Zusammenbau den Routen gibt (`app/compose.ts`), aus `all.ts` gezogen, damit beide unter der Grenze der
 * Zeilen bleiben; jede Route nimmt sich ihren Teil.
 */
import type { NativeExtensions } from '../../ports/native-extensions'
import type { CliCalls } from '../../ports/agent-cli'
import type { AbsolutePath } from '../../../shared/brands'
import type { AppFiles, SystemHost } from '../../host'
import type { ChatPreview, PreviewGuests } from '../../chat-preview'
import type { StudioToolCalls } from '../../ports/local-tools'
import type { ExplorerWatch, FileSearch, PreviewWatch, TextSearches } from '../../explorer'
import type { ClaudeReady, ClaudeStatusKeeper, ProviderStatusKeeper } from '../../claude-check'
import type { AppLanguage } from '../../i18n'
import type { EnvironmentFile, EnvironmentOpener } from '../../environment'
import type { Releases } from '../../releases'
import type { ProfileRoutes } from '../profile-routes'
import type { ClaudeCli } from '../../ports/claude-cli'
import type { ClaudeData } from '../../ports/claude-data'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { EnvironmentServices } from '../../ports/environment-services'
import type { Serially } from '../../../shared/util/serially'
import type { FileWatcher } from '../../ports/file-watcher'
import type { Git } from '../../ports/git'
import type { GitFiles } from '../../ports/git-files'
import type { HostPlatform } from '../../ports/host-platform'
import type { AppCommands, MenuHost } from '../../ports/menu-host'
import type { FolderLog, StartReporter } from '../../diagnostics'
import type { PreviewFields } from '../../ports/preview-fields'
import type { PtyPort } from '../../ports/pty'
import type { WindowRegistry } from '../../ports/window-registry'
import type { NativeSessions, Sessions } from '../../sessions'
import type { SettingsRouteParts } from './settings'
import type { ExtensionSettings, OpenedSettings, Settings } from '../../settings'
import type { Autopilot } from '../../autopilot'
import type { Leave } from '../../windows'
import type { Quit } from '../../quit'
import type { Disposable } from '../../ports/disposable'
import type { ImageResources } from '../../page/image-resources'
import type { ConnectionScopes } from '../../page/connection-scope'
import type { Terminals } from '../../terminal'
import type { AgentProvider } from '../../ports/agent-provider'
import type { Capabilities } from '../plugins/capabilities'
import type { SessionToolsRegister } from '../../sessions'
import type { CoreContributions } from '../plugins/contributions'
import type { LiveRun } from '../../agent-api'
import type { SessionServerFiles } from '../../ports/session-server-files'
import type { ExtensionToolAnswers } from '../plugins/extension-tool-answers'
import type { CoreApiClient } from '../plugins/core-context'
import type { ProviderRegistry, ProviderPolicy, ProviderPreferencesPort } from '../../providers'
import type { CommitTurns } from '../../ports/commit-turn'
import type { UnattendedAccount } from '../../ports/unattended-account'
import type { Imports } from '../../outside-file-sync'
import type { McpAccess, WorkContexts } from '../../work-contexts'
import type { UserExtensions } from '../plugins/user-extensions'
import type { RunningManifests } from './extension-events'
import type { LiveEvents, OwnEventSink } from '../../page/event-sink'
import type { EventSink } from '../../ports/event-sink'
import type { LocalEvents } from '../../page/local-events'
import type { EventJournal } from '../../ports/event-journal'
import type { Board, EnvironmentRuns, ReviewSources, RunActors } from '../../workflow'
import type { routeSandbox } from './sandbox'
import type { AppWindowShell } from './app'
import type { PluginPorts } from '../plugins'
import type { NewSessionRouteDependencies } from './new-session'
import type { SessionsDependencies } from './sessions'
import type { HostRoutes } from './user-extensions'
import type { routeMcpEndpoint } from './mcp-endpoint'
import type { routeExtensionHost } from './extension-host'
import type { ClaimTicket } from '../../ports/ticket-claims'
import type { AgentAccessDependencies } from './agent-access'
import type { AgentOperationParts, WindowServiceParts } from './agent-operations'
import type { AutopilotProposalDependencies } from './autopilot-proposals'
import type { ClientTokensDependencies } from './client-tokens'
import type { AgentDoorDependencies } from './agent-door'
import type { MinimapAgentsDependencies } from './minimap-agents'

/** Was gerade läuft: die Kern-Erweiterungen nach Kennung, die Nutzer-Erweiterungen je Umgebung mit ihrem Manifest. */
export interface RunningExtensions extends RunningManifests {
  running(id: string): boolean
}

/**
 * Was der Zusammenbau den Routen gibt (`app/compose.ts`); jede Route nimmt sich ihren Teil.
 */
export interface RouteDependencies
  extends
    Pick<WindowServiceParts, 'services'>,
    ProfileRoutes,
    InventoryRoutes,
    AgentAccessDependencies,
    ClientTokensDependencies,
    AutopilotProposalDependencies,
    AgentDoorDependencies,
    MinimapAgentsDependencies {
  /** Die Abos der Ereignisse des Katalogs je Verbindung (erweiterungen/14). */
  liveEvents: Pick<LiveEvents, 'subscribe' | 'ack'>
  /** Das Journal der Ereignisse zum Nachlesen (erweiterungen/15). */
  eventJournal: Pick<EventJournal, 'since'>
  /** Der Sink für eigene Ereignisse der Erweiterungen (erweiterungen/16). */
  ownEvents: OwnEventSink
  /** Der Sink für Ereignisse des Kerns, die eine Route selbst feststellt (Workflow-Läufe, architecture/128). */
  events: Pick<EventSink, 'publish'>
  /** Abonnenten im Hauptprozess: die Haupt-Teile der Kern-Erweiterungen (architecture/124). */
  localEvents?: Pick<LocalEvents, 'on' | 'every'>
  /** Der Lader der Nutzer-Erweiterungen (erweiterungen/10), mit dem Entwicklermodus (erweiterungen/13). */
  userExtensions: Pick<
    UserExtensions,
    | 'list'
    | 'trust'
    | 'revokeTrust'
    | 'keyOf'
    | 'environmentOf'
    | 'manifestOf'
    | 'readyManifests'
    | 'shownManifests'
    | 'exemptionChanged'
  >
  /** Die Aufsicht über den Erweiterungs-Host-Prozess und der Neustart der App (erweiterungen/12). */
  extensionHost: HostRoutes & Parameters<typeof routeExtensionHost>[1]
  /** Der Client der API v1 für die Kern-Erweiterungen (erweiterungen/19); ohne ihn scheitert erst ein Zugriff auf `api`. */
  coreApi?: CoreApiClient | undefined
  remote?: import('../../ports/remote-control').RemoteControl | undefined
  ideaPublish?: import('../../ports/idea-publish').IdeaPublish | undefined
  workPublish?: import('../../ports/work-publish').WorkPublish | undefined
  handedPulls?: import('../../ports/handed-pulls').HandedPulls | undefined
  /** Öffnet ein Projekt für das Handy, am Server ohne Fenster (`RemoteSources.openProject`). */
  openProject: import('../../device-sessions').RemoteSources['openProject']
  /** Bei `minimap serve --remote`: nimmt entgegen, womit das Terminal die Freigabe bedient. */
  serveShare?: import('../../device-sessions').RemoteSources['serveShare']
  /** `minimap serve --remote` wurde abgelehnt und endet gleich: Dann beginnt auch die Freigabe der Einstellung nicht. */
  shareRefused?: boolean | undefined
  /** Was Remote Control mit dem stillen Update abspricht (remote-control/121). */
  aroundUpdate?:
    | Pick<import('../../device-sessions').RemoteSources, 'shared' | 'projectsOpened' | 'updateNews'>
    | undefined
  /** Reicht den Weg, auf dem ein Agent aus seinem Chat abzweigt, an die Agenten-API (remote-control/211). */
  agentBranches?: import('../../device-sessions').RemoteSources['agentBranches']
  /** Ebenso den, auf dem er seinen Chat von Ereignissen wecken lässt (remote-control/138). */
  agentWakes?: import('../../device-sessions').RemoteSources['agentWakes']
  /** Ebenso den, auf dem er um das Anlegen von Berichten bittet (remote-control/143). */
  askForPages?: import('../../device-sessions').RemoteSources['askForPages']
  /** Ebenso den, auf dem er seinen Chat verknüpft (remote-control/238). */
  linkOwnChat?: import('../../device-sessions').RemoteSources['linkOwnChat']
  /** Die gekoppelten Geräte von Remote Control (agenten-zugriff/59); ohne sie lässt sich nichts freigeben. */
  devices?: import('../../agent-api').Devices | undefined
  /** Das bekannte Zertifikat dazu (agenten-zugriff/63); ohne es lässt sich nichts freigeben. */
  remoteCertificate?: import('../../agent-api').RemoteCertificate | undefined
  extensions?: NativeExtensions | undefined
  preview: ChatPreview
  workflowActors?: RunActors | undefined
  workflowCipher?: import('../../ports/workflow-cipher').WorkflowCipher | undefined
  platform: HostPlatform
  /** Der Startdienst über `claude` (cli-aufrufe/03): Start im Terminal. */
  claudeCalls: CliCalls
  commitTurns: CommitTurns
  routineFile?: import('../../ports/profile-document').ProfileDocument
  isolatedAssistants: import('../../ports/isolated-assistant').IsolatedAssistants
  cli: ClaudeCli
  directTerminalFor?: NewSessionRouteDependencies['directTerminalFor']
  claudeStatus: Pick<ClaudeStatusKeeper, 'status' | 'recheck'>
  providersStatus: Pick<ProviderStatusKeeper, 'status' | 'recheck'>
  data: ClaudeData
  sessionIdOf: NewSessionRouteDependencies['sessionIdOf']
  pty: PtyPort
  /** Die Terminals und der Zugang zu den Sessions (sessions/48). */
  terminals: Terminals
  sessions: Omit<
    SessionsDependencies,
    'list' | 'registry' | 'terminals' | 'menus' | 'scopes' | 'log' | 'quit' | 'promptText'
  >
  windows: AppWindowShell
  /** Befehle des App-Menüs aus der Suche (suche/02). */
  commands: AppCommands
  imports?: Imports
  imageNetwork: import('../../ports/image-network').ImageNetwork
  /** Kostenbuch (kosten/05) und Preise (kosten/03) für die Ansicht „Kosten“ (kosten/06). */
  costs: import('../../costs').CostParts
  gitFiles: GitFiles
  /** Der eine Weg zu Git (Port `Git`, architecture/134), gebaut in der festen Erweiterung Git. */
  git: Git
  /** Die Worktrees der Umgebungen (worktree-management/08), die Gruppe `worktrees` des Ports `Git`. */
  worktrees: Git['worktrees']
  files: EnvironmentFiles
  /** Der Wächter der App (Port `FileWatcher`, architecture/91). */
  watcher: FileWatcher
  /** Das Board: Gedächtnis des Lesens, Warteschlange und Wächter der Fenster (architecture/94). */
  board: Board
  automaticReview?: ReviewSources['automaticReview']
  /** Die Rückfragen mit ihrem Zustand (architecture/94). */
  leave: Leave
  feedback: Pick<import('../../agent-api').FeedbackService, 'beginInput' | 'forget'>
  quit: Quit
  registry: WindowRegistry
  /** Die Bereiche der Fenster, einmal im Zusammenbau gebaut (architecture/84). */
  scopes: ConnectionScopes
  /** Was ein Fenster höchstens einmal hat, je Zusammenbau eigens gebaut (architecture/99). */
  explorers: ExplorerWatch
  /** `ENVIRONMENT.md` je Fenster (ADR 0038). */
  environmentFile: EnvironmentFile
  /** Die Release-Dateien des Boards je Fenster (ADR 0042). */
  releases: Releases
  updates: import('./updates').UpdateActions
  previews: PreviewWatch
  /** Dieselbe Vorschau als Felder der Fenster, für eine Operation, die `slot` nimmt (git/13). */
  previewFields: PreviewFields
  images: ImageResources
  /** Die Dienste je Umgebung (agenten-zugriff/54). */
  services: EnvironmentServices
  /** Bibliothek der Workflows, Skills und Einrichtung schreiben in dieser Warteschlange je Projekt (workflow-board/85). */
  projectWrites: Serially
  /** Gibt dem Auflöser die Läufe je Umgebung, sobald sie mit den Routen entstanden sind (workflow-board/77). */
  connectWorkflowRuns(runs: Pick<EnvironmentRuns, 'create' | 'jobs'>): void
  searches: FileSearch
  /** Die Textsuche je Fenster (suche/06). */
  texts: TextSearches
  assistantProvider?: AgentProvider
  /** Der Anbieter für Züge im Hintergrund, ohne Hülle der Richtlinie (Kern-Erweiterungen wie die Inbox). */
  agentProvider: AgentProvider
  system: SystemHost
  /** Kontextmenüs (Port `MenuHost`, architecture/93). */
  menus: MenuHost
  appFiles: AppFiles
  nativeSessions: NativeSessions
  providers: ProviderRegistry
  /** Das Konto für Starts ohne Wahl im Dialog (mehrere-konten/08): das Standardkonto des Ordners. */
  unattendedAccount: UnattendedAccount
  policy: ProviderPolicy
  ownership: import('../../providers').SessionOwnership
  preferences: ProviderPreferencesPort
  /** Die Konten der Anbieter (mehrere-konten/02). */
  accounts: import('./accounts').Accounts
  /** Zustand und Modelle von Ollama für die Einstellungen (ollama-integration/09); fehlt: „nicht installiert“. */
  ollama?: import('../../ports/ollama-api').OllamaProbe | undefined
  list: Sessions
  opener: EnvironmentOpener
  /** Sandbox-Projekte (ADR 0048). */
  sandboxes: Parameters<typeof routeSandbox>[1]
  language: AppLanguage
  /** Die Prompttexte in der Sprache der App (cli-aufrufe/15, 17): derselbe Dienst wie für die Wege, die sie nehmen. */
  prompts: import('../../prompts').Prompts
  /** Die Abweichungen je Weg der CLI-Aufrufe (cli-aufrufe/08). */
  callOverrides: import('../../cli-calls').CliCallOverrides
  /** Das Programm je Anbieter (cli-aufrufe/07, 10): gewählt und geprüft, sonst automatisch. */
  programs: import('../../cli-calls').ProgramLookup
  /** Nur lesend: Branch, Basis und Worktrees für die Vorlagenvariablen der Starts (cli-aufrufe/35, 38). */
  gitCli: import('../../ports/git-reads').RouteReads
  claudeReady: ClaudeReady
  /** Die Einstellungen der App (app-rahmen/50). */
  settings: Settings & SettingsRouteParts & Pick<OpenedSettings, 'credentialFiles'> & { extensions: ExtensionSettings }
  /** Der MCP-Endpunkt (mcp-server/03). */
  mcpEndpoint: Parameters<typeof routeMcpEndpoint>[1] & Pick<import('../../mcp-endpoint').McpEndpoint, 'mount'>
  /** Die Anordnung der Felder je Umgebung (app-rahmen/43). */
  /** Die Wahl der rechten Seitenleiste je Umgebung (native-agent-sessions/53). */
  /** Das Protokoll des Prozesses (architecture/80). */
  log: FolderLog
  /** Die Zeile `start` im Protokoll (performance/03). */
  startReport: StartReporter
  /** Der Tray der App (app-rahmen/81); `refresh`, wenn sich ein Abschnitt einer Erweiterung ändert. */
  tray: { available(): boolean; refresh(): void }
  /** Die Wächter des Autopilots je Ordner (always-on-agents/04). */
  autopilot: Autopilot
  /** Reserviert ein Ticket gegen den Autopiloten, bevor ein Workflow-Auslöser darauf startet (workflows/28). */
  claimTicket(environment: AbsolutePath, ticket: string): ReturnType<ClaimTicket>
  /** Die Gäste des Kerns (erweiterungen/30): Browser-Tabs der Chat-Vorschau; das Studio meldet sich an (36). */
  guests: Pick<PreviewGuests, 'register' | 'studio' | 'isChat'> & Partial<Pick<PreviewGuests, 'activeMarking'>>
  /** Minimaps eigene Werkzeuge für Ollama: Das Studio bietet seines an, solange es läuft (erweiterungen/36). */
  localTools: { offerStudio(calls: StudioToolCalls): Disposable }
  /** Die Arbeitsstände je Projekt (M15, Ticket 49). */
  workContexts: WorkContexts
  /** Der optionale lokale MCP-Zugang der Arbeitsstände (M15, Ticket 69). */
  workContextMcp: McpAccess
  /**
   * Die Regeln der Antworten der Werkzeuge „extensions“ (erweiterungen/17, 32); `events_since` liest mit dem Katalog
   * zur Laufzeit nach (architecture/126). Grants und Pipe gehören der Erweiterungs-Entwicklung.
   */
  extensionToolAnswers: Pick<ExtensionToolAnswers, 'answer' | 'folderOf' | 'keyOf' | 'connectEvents'>
  /** Ob die App gerade endet (`quitFlow`). */
  quitting(): boolean
  /** Die Ports, die nur Erweiterungen brauchen (`AppParts.pluginPorts`, erweiterungen/05). */
  ports: PluginPorts & import('../../pull-requests').PrParts['ports']
  /** Der Behälter für die Beiträge der Erweiterungen zu Diensten des Kerns (erweiterungen/05). */
  contributions?: CoreContributions
  /** Die Fähigkeiten des Kerns mit ihren Anbietern (erweiterungen/26), etwa die Zustellung für den Workflow. */
  capabilities?: Pick<Capabilities, 'add' | 'get' | 'all'>
  /**
   * Die Anbieter von Werkzeugsätzen für Sessions (`session-tools`, erweiterungen/32 und 36), aus dem Register der
   * Fähigkeiten. Start, Inbox und Autopilot lesen nur diese.
   */
  sessionTools: SessionToolsRegister
  /** Der Server `minimap` für Sessions aus `claude --bg` (agenten-zugriff/27): beim ersten Start und vor jedem Wecken. */
  sessionServerFiles?: SessionServerFiles | undefined
  /** Das Tor der Agenten-API für Aufrufe aus einem Fenster (agenten-zugriff/43). */
  deviceGate?: import('../../ports/device-gate').DeviceGate | undefined
  agentGate: AgentOperationParts['gate']
  /** Dasselbe Tor für eine Kern-Erweiterung, die ohne Anfrage ruft (agenten-zugriff/48), etwa für eine Fähigkeit. */
  extensionGate: import('../../agent-api').AgentApiGate['forExtension']
  /** Sagt den Diensten der Umgebung und dem Eventkatalog, welche Erweiterungen laufen (workflow-board/71, agenten-zugriff/79). */
  connectExtensions?: ((extensions: RunningExtensions) => void) | undefined
  /** Gibt den Diensten der Umgebung, was für die Prüfung eines Tickets erst mit den Routen entsteht (workflow-board/79). */
  connectReview?: ((sources: ReviewSources) => void) | undefined
  /** Ebenso dem Assistenten der Workflows seinen Anbieter (workflow-board/83). */
  connectAssistant?: ((runtime: AssistantRuntime) => void) | undefined
  /** Die Läufe mit gültigem Token der Agenten-API (`SessionTokens.runs`). */
  agentRuns?: () => readonly LiveRun[]
}
