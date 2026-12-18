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
import type { ProcessMetrics } from '../ports/process-metrics'
import type { SystemProcesses } from '../ports/system-processes'
import type { AppCommands, MenuHost } from '../ports/menu-host'
import type { NativeIndex } from '../ports/native-index'
import type { StudioAppParts } from './studio-parts'
import type { InventoryReader } from '../ports/native-inventory'
import type { NativeExtensions } from '../ports/native-extensions'
import type { NativeAgentProvider } from '../ports/native-agent-provider'
import type { ImageNetwork } from '../ports/image-network'
import type { AppData } from '../ports/app-data'
import type { AgentProvider, AgentSessions } from '../ports/agent-provider'
import type { SessionPreferences } from '../ports/claude-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { InboxPorts } from './inbox-lifecycle'
import type { FileWatcher } from '../ports/file-watcher'
import type { GitCli } from '../ports/git-cli'
import type { GitFiles, PreparationFiles, WorktreeFiles } from '../ports/git-files'
import type { SetupShell } from '../ports/setup-shell'
import type { HostPlatform } from '../ports/host-platform'
import type { Logger } from '../ports/logger'
import type { PtyPort } from '../ports/pty'
import type { Disposable } from '../ports/disposable'
import type { EnvReading, EnvValues } from '../../shared/env-catalog'

/** Was der Hauptprozess von außen bekommt. */
export interface AppParts extends InboxPorts, StudioAppParts {
  workflowHttp?: WorkflowHttp
  workflowCipher?: WorkflowCipher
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
  native: {
    index?: NativeIndex
    inventory?: InventoryReader
    extensions?: NativeExtensions
    owners?(appFiles: AppFiles): CheckoutOwners
    codex(appFiles: AppFiles, owners?: CheckoutOwners): NativeAgentProvider & Disposable
    claude?(owners?: CheckoutOwners): NativeAgentProvider & Disposable
  }
  /** Die Fenster der App (`windows/windows.ts` über den Port `WindowHost`). */
  windows(parts: WindowParts): AppWindows
  /** Das native Menü und die Kontextmenüs (Port `MenuHost`, architecture/93). */
  menus: MenuHost
  /** Das Menü der App (`menu/menu.ts`); der Abbau nimmt seine Zuhörer ab. */
  menu(parts: MenuParts): Disposable & AppCommands
  /** Die Performance-Aufzeichnung im Ordner `diagnostics` der App-Daten (Port `Diagnostics`). */
  diagnostics(appFiles: Pick<AppFiles, 'file' | 'info'>, log: Pick<Logger, 'error'>): Diagnostics
  /** CPU und Speicher der Prozesse von Electron für den Systemmonitor (Port `ProcessMetrics`, systemmonitor/01). */
  processMetrics: ProcessMetrics
  /** Die Prozesse des Systems für die Zeile „Claude Code“ im Systemmonitor (Port `SystemProcesses`, systemmonitor/03). */
  systemProcesses: SystemProcesses
  /**
   * Die Teile, die ins Protokoll schreiben. Den Ordner der Protokolle kennt erst
   * die Hülle; `compose` legt das Protokoll an und baut damit diese Teile (architecture/80).
   */
  logged(log: Logger): LoggedParts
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
