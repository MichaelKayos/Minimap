import type { CheckoutOwners } from '../ports/checkout-owners'
import type { UnattendedStart } from '../autopilot'
import type { WorkflowHttp } from '../ports/workflow-http'
import type { WorkflowCipher } from '../ports/workflow-cipher'
import type { AppFiles, SystemHost } from '../host'
import type { ResolveExecutable } from '../providers'
import type { AppWindows, WindowParts } from '../windows'
import type { StartClock } from '../diagnostics'
import type { ProviderInstance } from '../ports/provider-instance'
import type { MenuParts } from '../menu'
import type { Diagnostics } from '../ports/diagnostics'
import type { TextSearch } from '../ports/text-search'
import type { MarkdownSource } from '../ports/markdown-source'
import type { ImportPlanner } from '../ports/import-planner'
import type { PluginPorts } from '../ipc/plugins'
import type { AppTray } from '../ports/app-tray'
import type { AppCommands, MenuHost } from '../ports/menu-host'
import type { NativeIndex } from '../ports/native-index'
import type { StudioAppParts } from './studio-parts'
import type { ExtensionHostAppParts } from './extension-host-parts'
import type { McpEndpointHostParts } from './mcp-endpoint-parts'
import type { InventoryReader } from '../ports/native-inventory'
import type { NativeExtensions } from '../ports/native-extensions'
import type { NativeAgentProvider } from '../ports/native-agent-provider'
import type { ImageNetwork } from '../ports/image-network'
import type { AppData } from '../ports/app-data'
import type { EventJournal } from '../ports/event-journal'
import type { AgentProvider, AgentSessions } from '../ports/agent-provider'
import type { SessionPreferences } from '../ports/claude-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FileWatcher } from '../ports/file-watcher'
import type { GitCli } from '../ports/git-cli'
import type { GitFiles, PreparationFiles, WorktreeFiles } from '../ports/git-files'
import type { SetupShell } from '../ports/setup-shell'
import type { HostPlatform } from '../ports/host-platform'
import type { Logger } from '../ports/logger'
import type { PtyPort } from '../ports/pty'
import type { Disposable } from '../ports/disposable'
import type { WorkContextStore } from '../ports/work-context-store'
import type { WorkContextMcpHost } from '../ports/work-context-mcp'
import type { EnvReading, EnvValues } from '../../shared/env-catalog'
import type { AbsolutePath } from '../../shared/brands'
import type { EndpointVariables } from '../mcp-endpoint'

/** Was der Hauptprozess von außen bekommt. */
export interface AppParts extends StudioAppParts {
  workflowHttp?: WorkflowHttp
  /**
   * Die Ports des Workflows, wie sie die Routen nehmen: Verschlüsselung der Geheimnisse, dazu Quelle
   * (nur lesend) sowie Übersicht und Plan außerhalb der Ereignisschleife eines Imports (workflow-board/60).
   */
  workflowPorts: { workflowCipher?: WorkflowCipher; markdownSource: MarkdownSource; importPlanner: ImportPlanner }
  resolveCodex?: ResolveExecutable
  directTerminal?: (settings: () => { enabled: boolean; file?: string }) => NonNullable<ProviderInstance['terminal']>
  imageNetwork: ImageNetwork
  platform: HostPlatform
  accountQuotas?: (configured: () => string | undefined) => import('../ports/account-quota').AccountQuota[]
  files: EnvironmentFiles
  /** Der eine Wächter der App: Explorer, Board und die Dateien von Claude Code (architecture/91). */
  watcher: FileWatcher
  textSearch: TextSearch
  gitFiles: GitFiles & WorktreeFiles & PreparationFiles
  /** `git` aus dem PATH, nur mit den Befehlen aus ADR 0016 und 0017. */
  gitCli: GitCli
  /** Die Shell für die Befehle, die einen neuen Worktree vorbereiten (worktree-management/06). */
  setupShell: SetupShell
  /**
   * Die Terminals: unter Windows im PTY-Helfer, sonst im Hauptprozess. Startet
   * nichts von selbst, erst mit `warmUp` oder dem ersten Terminal.
   */
  pty(log: Logger, appFiles: AppFiles): PtyPort
  /** Die Dateien der App im Ordner `userData`; den Ordner kennt erst die Hülle. */
  appData(file: AppFiles['file'], log: Logger): AppData
  /** Der private Bestand der Arbeitsstände im Ordner `userData` (M15, Ticket 49). */
  workContexts(file: AppFiles['file']): WorkContextStore
  /** Pipe und Dateien des optionalen MCP-Zugangs (M15, Ticket 69); ohne bleibt der Textweg. */
  workContextMcp?(appFiles: AppFiles): WorkContextMcpHost
  /** Das Journal der Ereignisse im Ordner `userData/events` (erweiterungen/15). */
  eventJournal(folder: AbsolutePath, log: Logger['error']): EventJournal
  /** Der MCP-Endpunkt (mcp-server/03): HTTP-Host auf 127.0.0.1 und die Token-Datei unter den Nutzerdaten. */
  mcpEndpoint(appFiles: AppFiles): McpEndpointHostParts
  native: {
    index?: NativeIndex
    inventory?: InventoryReader
    extensions?: NativeExtensions
    owners?(appFiles: AppFiles): CheckoutOwners
    /** `environment`: die Variablen des MCP-Endpunkts für die Prozesse, die der Anbieter startet (mcp-server/03). */
    codex(
      appFiles: AppFiles,
      owners?: CheckoutOwners,
      environment?: EndpointVariables
    ): NativeAgentProvider & Disposable
    claude?(owners?: CheckoutOwners, environment?: EndpointVariables): NativeAgentProvider & Disposable
  }
  /** Die Fenster der App (`windows/windows.ts` über den Port `WindowHost`). */
  windows(parts: WindowParts): AppWindows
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
  pluginPorts: PluginPorts
  /** Der eine Tray der App (ADR 0025); Erweiterungen liefern ihm Abschnitte zu (erweiterungen/05). */
  appTray?: AppTray
  /** Der Erweiterungs-Host-Prozess für Haupt-Teile von Nutzer-Erweiterungen (erweiterungen/12); ohne ihn läuft keiner. */
  extensionHost?: ExtensionHostAppParts
  /**
   * Die Teile, die ins Protokoll schreiben. Den Ordner der Protokolle kennt erst
   * die Hülle; `compose` legt das Protokoll an und baut damit diese Teile (architecture/80). `environment`: die
   * Variablen des MCP-Endpunkts für die Turns ohne Terminal (mcp-server/03, Q9).
   */
  logged(log: Logger, environment?: EndpointVariables): LoggedParts
  /** Die Uhr für die Zeile `start`; nur Tests geben eine andere (performance/03). */
  startClock?: StartClock
  /** Nur für den E2E-Einstieg. */
  exposeUnattendedStart?: (start: UnattendedStart) => void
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
}
