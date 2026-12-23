import type { Profile } from '../ports/profile'
import type { PathPlatform } from '../../shared/path-containment'
import type { AutopilotLocks } from '../ports/autopilot-locks'
import type { CheckoutOwners } from '../ports/checkout-owners'
import type { UnattendedStart } from '../autopilot'
import type { WorkflowHttp } from '../ports/workflow-http'
import type { WorkflowCipher } from '../ports/workflow-cipher'
import type { AppFiles, SystemHost } from '../host'
import type { AppWindows, WindowParts } from '../windows'
import type { StartClock } from '../diagnostics'
import type { ProviderInstance } from '../ports/provider-instance'
import type { OllamaProbe } from '../ports/ollama-api'
import type { LocalToolSources } from '../ports/local-tools'
import type { Settings } from '../settings'
import type { MenuParts } from '../menu'
import type { Diagnostics } from '../ports/diagnostics'
import type { TextSearch } from '../ports/text-search'
import type { MarkdownSource } from '../ports/markdown-source'
import type { ImportPlanner } from '../ports/import-planner'
import type { PluginPorts } from '../ipc/plugins'
import type { AppTray } from '../ports/app-tray'
import type { LocalToolHost } from '../ports/studio-tool'
import type { AppCommands, MenuHost } from '../ports/menu-host'
import type { NativeIndex } from '../ports/native-index'
import type { ExtensionHostAppParts } from './extension-host-parts'
import type { CoreConnectionIpc } from '../adapters/electron/core-connection'
import type { McpEndpointHostParts } from './mcp-endpoint-parts'
import type { InventoryReader } from '../ports/native-inventory'
import type { FolderFactsReader } from '../ports/native-folder-facts'
import type { NativeExtensions } from '../ports/native-extensions'
import type { NativeAgentProvider } from '../ports/native-agent-provider'
import type { ImageNetwork } from '../ports/image-network'
import type { CostParts } from '../costs'
import type { CostBookNeeds } from './cost-parts'
import type { EventJournal } from '../ports/event-journal'
import type { AgentProvider, AgentSessions } from '../ports/agent-provider'
import type { SessionPreferences } from '../ports/claude-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FileWatcher, WatchInventory } from '../ports/file-watcher'
import type { GitAdapters } from '../ports/git-adapters'
import type { GitHubClient } from '../ports/github-client'
import type { HostPlatform } from '../ports/host-platform'
import type { Logger } from '../ports/logger'
import type { PtyPort } from '../ports/pty'
import type { ImportParts } from '../outside-file-sync'
import type { BrowserHost } from '../ports/browser-host'
import type { Disposable } from '../ports/disposable'
import type { InteractionLaunch } from '../ports/interaction-launch'
import type { WorkContextStore } from '../ports/work-context-store'
import type { WorkContextMcpHost } from '../ports/work-context-mcp'
import type { EnvReading, EnvValues } from '../../shared/env-catalog'
import type { AbsolutePath } from '../../shared/brands'
import type { EndpointVariables, SessionVariables } from '../mcp-endpoint'
import type { SessionAgentApi, SessionServerCommand, SessionServerFor } from '../../shared/agent-api/session-server'
import type { PlatformId } from '../ports/host-platform'
import type { AgentDoorHost } from '../ports/agent-api-door'
import type { WindowCapture } from '../ports/window-capture'
import type { ClientTokenFile } from '../ports/client-tokens'
import type { ClientTokens } from '../agent-api'
import type { Prompts } from '../prompts'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import type { AgentPrograms, CliCalls, LocateProgram } from '../ports/agent-cli'
import type { StoredOverrides } from '../../shared/cli-calls/types'

/** Was der Hauptprozess von außen bekommt. */
/** Was die Turns von Claude nativ über die Werkzeuge der CLI hinaus bekommen. */
interface ClaudeTurnParts {
  /** Die Vorbereitung eines Laufs für `minimap-interactions` (Erweiterung Interaktionsseiten). */
  interactions?: InteractionLaunch | undefined
  /**
   * Das Token je Session für die Turns, die `agentApi` (den Server `minimap` in `--mcp-config`, agenten-zugriff/11)
   * bekommen (agenten-zugriff/15).
   */
  sessionTokens?: SessionVariables | undefined
  agentApi?: SessionAgentApi | undefined
  /** `safe-mode` aus `cli-calls.json` (cli-aufrufe/08), je Turn gelesen. */
  safeMode?: (() => boolean) | undefined
  /** Die Prompttexte in der Sprache der App (cli-aufrufe/42), aus `LoggedParts`. */
  promptText?: PromptTextOf | undefined
  /** Die gespeicherten Abweichungen je Weg (cli-aufrufe/08); der Startdienst legt sie über jeden Start. */
  stored?: StoredOverrides | undefined
}

export interface AppParts {
  runtimeInventory?: (
    read: ReturnType<typeof import('../page/runtime-inventory').createRuntimeInventory>['read']
  ) => void
  /** Die Gastseiten der Chat-Vorschau und der Browser-Tabs (Port `BrowserHost`, design-studio/09, erweiterungen/30). */
  browserHost(log: Pick<Logger, 'error'>, consoleLine?: (tabId: string, line: string) => void): BrowserHost
  autopilotLocks?(directory: string): AutopilotLocks
  workflowHttp?: WorkflowHttp
  /**
   * Die Ports des Workflows, wie sie die Routen nehmen: Verschlüsselung der Geheimnisse, dazu Quelle
   * (nur lesend) sowie Übersicht und Plan außerhalb der Ereignisschleife eines Imports (workflow-board/60).
   */
  workflowPorts: { workflowCipher?: WorkflowCipher; markdownSource: MarkdownSource; importPlanner: ImportPlanner }
  /** Die automatische Programmsuche je Anbieter und die Probe `--version` (cli-aufrufe/07); den Rest hält `ProgramLookup`. */
  agentPrograms: AgentPrograms
  /** `locate`: das Programm von Codex aus der einen Programmsuche (cli-aufrufe/07). */
  directTerminal?: (
    settings: () => { enabled: boolean },
    locate: LocateProgram,
    /** Die gespeicherten Abweichungen je Weg (cli-aufrufe/08). */
    stored?: StoredOverrides
  ) => NonNullable<ProviderInstance['terminal']>
  imports?: (root: string) => ImportParts
  imageNetwork: ImageNetwork
  /**
   * Das lokale Kostenbuch (kosten/05) über den Verbrauch aus den Transkripten von Claude Code (kosten/02,
   * `cost-parts.ts`); App-Daten und Worktrees gibt der Zusammenbau.
   */
  costs(needs: CostBookNeeds): CostParts
  platform: HostPlatform
  /** Der Startdienst über `claude` der Plattform, ohne Endpunkt der Agenten: Menü, Start im Terminal, Commit-Vorschlag. */
  claudeCalls: CliCalls
  github: GitHubClient
  accountQuotas?: (
    locate: LocateProgram,
    /** Die gespeicherten Abweichungen je Weg (cli-aufrufe/08). */
    stored?: StoredOverrides
  ) => import('../ports/account-quota').AccountQuota[]
  files: EnvironmentFiles
  /** Der eine Wächter der App: Explorer, Board und die Dateien von Claude Code (architecture/91). */
  watcher: FileWatcher
  watchInventory?: WatchInventory
  textSearch: TextSearch
  /** Die Dateien des Git-Ordners; daraus und aus `gitCli` baut die Erweiterung Git den Port `Git` (architecture/134). */
  gitFiles: GitAdapters['gitFiles']
  /** `git` aus dem PATH, nur mit den Befehlen aus ADR 0016 und 0017; nur für den Port `Git`. */
  gitCli: GitAdapters['gitCli']
  /** Die Shell für die Befehle, die einen neuen Worktree vorbereiten (worktree-management/06). */
  setupShell: GitAdapters['setupShell']
  /**
   * Die Terminals: unter Windows im PTY-Helfer, sonst im Hauptprozess. Startet
   * nichts von selbst, erst mit `warmUp` oder dem ersten Terminal.
   */
  pty(log: Logger, appFiles: AppFiles): PtyPort
  /** Die Dateien der App im Ordner `userData`; den Ordner kennt erst die Hülle. */
  profile(file: AppFiles['file'], log: Logger, paths: PathPlatform): Profile
  /** Der private Bestand der Arbeitsstände im Ordner `userData` (M15, Ticket 49). */
  workContexts(file: AppFiles['file']): WorkContextStore
  /** Pipe und Dateien des optionalen MCP-Zugangs (M15, Ticket 69); ohne bleibt der Textweg. */
  workContextMcp?(appFiles: AppFiles): WorkContextMcpHost
  /** Das Journal der Ereignisse im Ordner `userData/events` (erweiterungen/15). */
  eventJournal(folder: AbsolutePath, log: Logger['error']): EventJournal
  /** Der MCP-Endpunkt (mcp-server/03): HTTP-Host auf 127.0.0.1 und die Token-Datei unter den Nutzerdaten. */
  mcpEndpoint(appFiles: AppFiles): McpEndpointHostParts
  /** Die Datei der Client-Tokens fremder Clients unter den Nutzerdaten (agenten-zugriff/15). */
  clientTokenFile(appFiles: AppFiles): ClientTokenFile
  /** Die lokale Tür der Agenten-API für die CLI (agenten-zugriff/16): Pipe oder Socket, Adresse unter den Nutzerdaten. */
  agentDoorHost(appFiles: AppFiles, system: PlatformId): AgentDoorHost
  /** Die Aufnahme eines Fensters für den Blick der Agenten-API (agenten-zugriff/09); speichert nichts. */
  windowCapture: WindowCapture
  /** Wie Claude nativ und Codex den Server `minimap` für eigene Sessions starten (agenten-zugriff/11); ohne: nicht. */
  agentApiServer?(appFiles: AppFiles): SessionServerCommand
  native: {
    remote?: import('../ports/remote-control').RemoteControl
    index?: NativeIndex
    inventory?: InventoryReader
    /** Repository und Gedächtnis des Arbeitsordners einer Session (native-agent-sessions/57). */
    folderFacts?: FolderFactsReader
    extensions?: NativeExtensions
    owners?(appFiles: AppFiles): CheckoutOwners
    /** `environment`: die Variablen des MCP-Endpunkts für die Prozesse, die der Anbieter startet (mcp-server/03). */
    codex(
      appFiles: AppFiles,
      owners?: CheckoutOwners,
      environment?: EndpointVariables,
      agentApi?: SessionServerFor,
      /** Das Programm von Codex aus der einen Programmsuche (cli-aufrufe/07). */
      locate?: LocateProgram,
      /** Die gespeicherten Abweichungen je Weg (cli-aufrufe/08). */
      stored?: StoredOverrides
    ): NativeAgentProvider & Disposable
    /** `turns`: was die Turns über die Werkzeuge der CLI hinaus bekommen (`ClaudeTurnParts`). */
    claude?(
      owners?: CheckoutOwners,
      environment?: EndpointVariables,
      turns?: ClaudeTurnParts
    ): NativeAgentProvider & Disposable
  }
  /** Die Fenster der App (`windows/windows.ts` über den Port `WindowHost`). */
  windows(parts: WindowParts, headless?: boolean): AppWindows
  /** Das native Menü und die Kontextmenüs (Port `MenuHost`, architecture/93). */
  menus: MenuHost
  /** Das Menü der App (`menu/menu.ts`); der Abbau nimmt seine Zuhörer ab. */
  menu(parts: MenuParts): Disposable & AppCommands
  /** Die Performance-Aufzeichnung im Ordner `diagnostics` der App-Daten (Port `Diagnostics`). */
  diagnostics(appFiles: Pick<AppFiles, 'file' | 'info'>, log: Pick<Logger, 'error'>): Diagnostics
  /**
   * Die Ports, die nur Erweiterungen brauchen, je Port aus den `Parts` ihres Haupt-Teils (erweiterungen/05); der
   * Zusammenbau reicht sie durch, ohne sie zu kennen. Systemmonitor: `processMetrics` (Prozesse von Electron,
   * systemmonitor/01) und `systemProcesses` (Zeile „Claude Code“, systemmonitor/03); Inbox: `inboxJournal`,
   * `inboxHost`, `systemNotice` und `autopilotQuestions` (erweiterungen/08).
   */
  // Die Sicherung beim Entfernen und der Autopilot brauchen den Git-Port auch ohne PR-Oberfläche.
  pluginPorts: PluginPorts & import('../pull-requests').PrParts['ports']
  /**
   * Pipe und Dateien des Servers `minimap-interactions` für den Kern: Ist die Erweiterung „Interaktionen“ aus, leert er
   * damit vor dem Wecken die Datei einer Session (R5). Die Erweiterung bekommt ihren eigenen aus `pluginPorts`.
   */
  interactionsTool?(appFiles: AppFiles): LocalToolHost
  /** Der eine Tray der App (ADR 0025); Erweiterungen liefern ihm Abschnitte zu (erweiterungen/05). */
  appTray?: AppTray
  /** Der Erweiterungs-Host-Prozess für Haupt-Teile von Nutzer-Erweiterungen (erweiterungen/12); ohne ihn läuft keiner. */
  extensionHost?: ExtensionHostAppParts
  /**
   * Die Verbindung der Kern-Erweiterungen im Prozess für ihre API v1 (erweiterungen/19); ohne sie scheitert erst eine
   * Kern-Erweiterung, die `api` nutzt.
   */
  coreConnection?: CoreConnectionIpc
  /**
   * Die Teile, die ins Protokoll schreiben. Den Ordner der Protokolle kennt erst
   * die Hülle; `compose` legt das Protokoll an und baut damit diese Teile (architecture/80). `environment`: die
   * Variablen des MCP-Endpunkts für die Turns ohne Terminal (mcp-server/03, Q9). `appFiles`: die Ordner der App,
   * etwa für die Kontextdateien von Ollama (ollama-integration/06). `settings`: die Einstellungen, erst beim Aufruf
   * gefragt, etwa für Port und `num_ctx` je Modell von Ollama (ollama-integration/09); fehlt, gelten die Vorgaben.
   * `localTools`: Minimaps eigene Werkzeuge (Erweiterungen, Studio) für die Schleife von Ollama, erst bei einem
   * Lauf gefragt, denn sie entstehen nach diesen Teilen (ollama-integration/10). `prompts`: die Prompttexte in der
   * Sprache der App für die Agenten-Turns (cli-aufrufe/17) und den Systemprompt von Ollama (cli-aufrufe/21), erst beim
   * Turn gefragt; fehlt, gelten die englischen Vorgaben.
   */
  logged(
    log: Logger,
    environment?: EndpointVariables,
    appFiles?: Pick<AppFiles, 'file'>,
    settings?: () => Pick<Settings, 'get'>,
    localTools?: () => LocalToolSources,
    prompts?: () => Pick<Prompts, 'text' | 'filled'>,
    /** Das Programm je Anbieter aus der einen Programmsuche (cli-aufrufe/07), erst beim Start gefragt. */
    locate?: LocateProgram,
    /** Die gespeicherten Abweichungen je Weg (cli-aufrufe/08), erst beim Start gefragt. */
    stored?: StoredOverrides
  ): LoggedParts
  /** Die Uhr für die Zeile `start`; nur Tests geben eine andere (performance/03). */
  startClock?: StartClock
  /** Nur für den E2E-Einstieg. */
  exposeUnattendedStart?: (start: UnattendedStart) => void
  /** Nur für den E2E-Einstieg: Client-Tokens anlegen und widerrufen (agenten-zugriff/15). */
  exposeClientTokens?: (tokens: Pick<ClientTokens, 'create' | 'revoke'>) => void
  /** Die Variablen `MINIMAP_*`, einmal am Start gelesen (architecture/119); fehlt: keine Zeile im Protokoll. */
  env?: EnvReading
  /** `MINIMAP_LANGUAGE`, bei jeder Frage gelesen: Die E2E-Suite ändert sie im laufenden Prozess (`shared/env-catalog.ts`). */
  fixedLanguage?: () => EnvValues['MINIMAP_LANGUAGE']
}

/** Was `AppParts.logged` mit dem Protokoll baut. */
interface LoggedParts extends SystemHost {
  agentProvider: AgentProvider & { sessions: AgentSessions }
  additionalProviders?: readonly ProviderInstance[]
  sessionPreferences: SessionPreferences
  /** Zustand und Modelle von Ollama für die Einstellungen (ollama-integration/09); fehlt: „nicht installiert“. */
  ollama?: OllamaProbe
  /** Gespräche und MCP-Server der Schleife von Ollama (ollama-integration/11); ihr Abbau mit der App beendet sie. */
  localServers?: Disposable
  /** Die Prompttexte in der Sprache der App mit Bausteinen (cli-aufrufe/42), für Teile, die erst danach entstehen. */
  promptText?: PromptTextOf | undefined
}
