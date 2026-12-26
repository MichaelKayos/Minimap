import { jsonProfile } from '../adapters/app-data/profile'
import { projectPlaces } from '../adapters/node-files/project-places'
import { jsonFolderData } from '../adapters/app-data/folder-data'
/**
 * Die echten Bausteine für `compose`: Plattform des laufenden Systems, CLI, Agent SDK,
 * Dateien von Claude Code und der Umgebung, der Wächter (chokidar), die Textsuche (ripgrep), PTY, App-Daten, Fenster, Menüs und
 * Aufzeichnung, Dialoge, Shell und Zwischenablage von Electron, dazu die Hülle der App (`hostShell`).
 * Nur hier werden Adapter für den Zusammenbau gewählt (architecture/92).
 */
import { outsideFiles } from '../adapters/node-files/outside-files'
import { createImportStore } from '../adapters/sqlite/import-store'
import { importGit } from '../adapters/git-cli/import-git'
import { autopilotLocks } from '../adapters/app-data/autopilot-locks'
import { instanceLock } from '../adapters/app-data/instance-lock'
import { join } from 'node:path'
import { app, MessageChannelMain, safeStorage } from 'electron'
import { workflowHttp } from '../adapters/node-https/workflow-http'
import { electronWorkflowCipher } from '../adapters/electron/workflow-cipher'
import { appTray } from '../adapters/electron/app-tray'
import { statusNotifierWatched } from '../adapters/platform/status-notifier'
import { showSystemNotice } from '../adapters/electron/system-notice'
import { inboxHost } from '../adapters/app-data/inbox-host'
import { inboxHttpServer } from '../adapters/inbox-stdio/http-server'
import { imageNetwork } from '../adapters/node-https/image'
import { inboxJournal } from '../adapters/app-data/inbox-journal'
import { fileEventJournal } from '../adapters/event-journal'
import { studioCaptures } from '../adapters/app-data/studio-captures'
import { createAppData } from '../adapters/app-data'
import { jsonWhiteboards } from '../adapters/app-data/whiteboard-profile'
import { createSqliteWorkContexts } from '../adapters/sqlite/work-contexts'
import { workContextMcpHost } from '../adapters/work-context-mcp/host'
import { claudeAccounts } from '../adapters/claude-account'
import { geminiProvider } from '../adapters/gemini-provider'
import { foreignServers } from '../local-agent'
import { localAgentEnd, mcpClientsOn, ollamaParts } from './ollama-host-parts'
import type { AppFiles } from '../host'
import { claudeAgentCli } from '../adapters/platform/agent-cli'
import { createCliCalls, type ReadBranches } from '../cli-calls'
import { readBranchAndBase } from '../sessions'
import { codexAgent } from '../adapters/codex/agent'
import { codexTerminal } from '../adapters/codex/terminal'
import { agentPrograms } from '../adapters/agent-programs'
import { electronAppShell } from '../adapters/electron/app-shell'
import { coreConnectionIpc } from '../adapters/electron/core-connection'
import { electronHostSpawn, extensionHostIpc } from '../adapters/electron/extension-host-port'
import { relaunchApp } from '../adapters/electron/relaunch'
import { electronBrowserHost } from '../adapters/electron/browser-host'
import { createSourcePolicy } from '../adapters/electron/guest-policy'
import { createDenyProxy } from '../adapters/electron/guest-proxy'
import { createInteractionPolicy } from '../adapters/electron/interaction-policy'
import { frozenSnapshots, interactionPackages, packageFiles } from '../adapters/node-files/interaction-packages'
import { interactionFileCopies, readFileCopy } from '../adapters/node-files/interaction-file-copies'
import { electronClipboard } from '../adapters/electron/clipboard'
import { electronDialog } from '../adapters/electron/dialog'
import { electronExportRenderer } from '../adapters/electron/export-renderer'
import { exportFiles } from '../adapters/node-files/export-file'
import { electronDiagnostics } from '../adapters/electron/diagnostics'
import { electronProcessMetrics } from '../adapters/electron/process-metrics'
import { electronMenuHost } from '../adapters/electron/menus'
import { electronShell } from '../adapters/electron/shell'
import { nativeHostParts } from './native-host-parts'
import { electronWindowHost, windowOfPage } from '../adapters/electron/windows'
import { usageTranscripts } from '../adapters/claude-data'
import { fileWatcher, realPathOf } from '../adapters/chokidar/file-watcher'
import { createWatchHubs } from '../environment'
import { azureCliPorts } from '../adapters/azure-cli/ports'
import { originUrl } from '../adapters/azure-cli/origin'
import { createGitHubClient } from '../adapters/github-cli'
import { handedPullsOf } from '../adapters/git-cli/handed-pulls'
import type { GitHubClient } from '../ports/github-client'
import { createPersonalGit } from '../adapters/git-cli/personal'
import { createPullRequestGit } from '../adapters/git-cli/pr-git'
import { gitCliOn } from '../adapters/git-cli/git-cli'
import { nodeAccountFolders } from '../adapters/node-files/account-folders'
import { sandboxGit } from '../adapters/git-cli/sandbox'
import { nodeGitFiles } from '../adapters/node-files/git-files'
import { environmentFiles } from '../adapters/node-files/text-files'
import { sandboxFolders } from '../adapters/node-files/sandbox-folders'
import { nodeMarkdownSource } from '../adapters/node-files/markdown-source'
import { createImportPlanner } from '../adapters/import-planner'
import {
  listProcesses,
  noSystemProcesses,
  psSystemProcesses,
  sharedProcessList,
  type SharedProcessList
} from '../adapters/node-pty/process-list'
import type { SystemProcesses } from '../ports/system-processes'
import { unixPty } from '../adapters/node-pty/unix'
import { jobObjectAddon, windowsPty } from '../adapters/node-pty/win32/pty'
import { platform as systemPlatform } from '../adapters/platform'
import { withRequiredGit } from '../adapters/platform/required-git'
import { setupShellOn } from '../adapters/setup-shell/setup-shell'
import { extensionToolsHost } from '../adapters/extension-tools/host'
import { extensionToolsHttpServer } from '../adapters/extension-tools/http-server'
import { extensionToolsInProcess } from '../adapters/extension-tools/in-process'
import { nodeMcpHttpHost } from '../adapters/mcp-http/http-host'
import { nodeMcpTokenFile } from '../adapters/mcp-http/token-file'
import { mcpTokenPath } from './mcp-endpoint-parts'
import { noEndpointVariables } from '../mcp-endpoint'
import { studioToolHost } from '../adapters/studio-tool/host'
import { ripgrepTextSearch } from '../adapters/ripgrep/text-search'
import type { AppIpcEvent } from '../ipc/sender'
import { installMenu } from '../menu'
import type { AppShell } from '../ports/app-shell'
import type { BrowserHost } from '../ports/browser-host'
import type { GuestCopies } from '../ports/interaction-packages'
import type { AppTray } from '../ports/app-tray'
import type { Logger } from '../ports/logger'
import type { GuestProposal } from '../../shared/interactions/guest-bridge'
import type { SavedGuestState } from '../../shared/interactions/guest-checkpoint'
import type { NetworkResult } from '../../shared/interactions/network-access'
import type { HostPlatform, PlatformId } from '../ports/host-platform'
import { createWindows } from '../windows'
import { ollamaMcpServers } from '../settings'
import type { AppParts } from './app-parts'
import { claimCache } from './autopilot-cache'
import { promptsOf } from './call-host-parts'
import { agentApiHostParts } from './agent-api-host-parts'
import { codexTurnPlace } from './codex-turn-place'
import { claudeAgentsOn, quotaParts } from './claude-host-parts'
import { costParts } from './cost-parts'
import { envValue, readEnv } from '../../shared/env-catalog'
import { SAFE_MODE_SWITCH } from '../../shared/extension-api/host-process'

/**
 * `platform`: das System, nach dem sich CLI, Dateien von Claude Code und PTY
 * richten. Der E2E-Einstieg gibt einen Ersatz (`tests/fakes/platform.ts`).
 */
export function hostParts(host: HostPlatform = systemPlatform): AppParts {
  const platform = withRequiredGit(host)
  const github = host === systemPlatform ? createGitHubClient() : createGitHubClient(async () => undefined)
  // Das Hauptbündel neben `extension-host.js`: Beim Entwickeln startet Electron damit die MCP-Prozesse (P1-9).
  const mainEntry = join(import.meta.dirname, 'index.js')
  const processList = sharedProcessList(listProcesses)
  // Ein Wächter je Wurzel: Den Adapter bekommt nur der Verteiler, alle anderen ihn (architecture/137).
  const watcher = createWatchHubs({ watcher: fileWatcher, realpath: realPathOf })
  // Branch und Basis für Vorlagenvariablen in den Zusätzen jedes Wegs (cli-aufrufe/35, Q26).
  const branches: ReadBranches = (cwd) => readBranchAndBase(gitCliOn(platform), cwd)
  // Der Startdienst je Konto (mehrere-konten/04); das Register verbindet `composeAccounts`.
  const accounts = claudeAccounts()
  return {
    platform,
    claudeCalls: (stored, programs) => createCliCalls(claudeAgentCli(platform), stored, branches, programs, platform),
    github,
    handedPulls: handedPullsOf(platform, github),
    autopilotLocks,
    // Der Katalog der Umgebungsvariablen (architecture/119): hier am Rand gelesen, `compose` schreibt die Befunde ins Protokoll.
    env: readEnv(process.env),
    fixedLanguage: () => envValue(process.env, 'MINIMAP_LANGUAGE'),
    agentPrograms: (appFiles) => agentPrograms(platform, undefined, appFiles.file('codex')),
    ...directTerminalOn(platform, mainEntry),
    ...(host === systemPlatform && quotaParts(accounts)),
    imports: (root) => ({ store: createImportStore(root), files: outsideFiles(), git: importGit(platform) }),
    imageNetwork,
    accountFolders: nodeAccountFolders,
    costs: (needs) => {
      const usage = usageTranscripts(() => platform.claudeDir(), needs.usageFolders)
      return costParts({ usageTranscripts: usage, platform }, needs)
    },
    files: environmentFiles,
    browserHost: (log, consoleLine) =>
      electronBrowserHost({
        log,
        ...(consoleLine && { consoleLine }),
        policy: createSourcePolicy({ files: environmentFiles, proxy: createDenyProxy() })
      }),
    watcher,
    watchInventory: watcher.inventory,
    textSearch: ripgrepTextSearch,
    appTray: trayOn(platform.id),
    gitFiles: nodeGitFiles,
    gitCli: gitCliOn(platform),
    sandbox: {
      folders: sandboxFolders(),
      git: sandboxGit(platform),
      data: (file, log, paths) => jsonFolderData(createAppData(file, log), file, log, paths),
      lock: instanceLock
    },
    setupShell: setupShellOn(platform),
    pty: ptyOn(platform.id, processList),
    profile: (file, log, paths) => jsonProfile(createAppData(file, log), log, paths, projectPlaces),
    workContexts: (file) => createSqliteWorkContexts(file('work-contexts.sqlite')),
    // Der optionale MCP-Zugang (M15, Ticket 69): Pipe und Dateien erst nach ausdrücklicher Aktivierung.
    workContextMcp: (appFiles) =>
      workContextMcpHost({
        folder: appFiles.file('work-context-mcp'),
        packaged: appFiles.info().packaged,
        system: platform.id,
        execPath: process.execPath,
        entry: mainEntry
      }),
    eventJournal: (folder, log) => fileEventJournal({ folder, log }),
    // Der MCP-Endpunkt (mcp-server/03): ab Werk aus; die Token-Datei liegt unter den Nutzerdaten.
    mcpEndpoint: (appFiles) => ({ http: nodeMcpHttpHost(), tokenFile: nodeMcpTokenFile(mcpTokenPath(appFiles)) }),
    agentJournalKey: (appFiles) => nodeMcpTokenFile(appFiles.file('minimap-agents', 'journal-key')),
    ...agentApiHostParts(platform.id, mainEntry),
    native: nativeHostParts(platform, github, branches, accounts),
    workflowHttp,
    workflowPorts: {
      workflowCipher: electronWorkflowCipher(safeStorage, platform.id),
      markdownSource: nodeMarkdownSource,
      importPlanner: createImportPlanner()
    },
    // Der Erweiterungs-Host-Prozess (erweiterungen/12): gebaut neben `index.js` (`mainInputs` in
    // `electron.vite.config.ts`); `--safe-mode` startet ohne ihn (Q23).
    extensionHost: {
      ipc: extensionHostIpc(electronHostSpawn(join(import.meta.dirname, 'extension-host.js'))),
      safeMode: process.argv.includes(SAFE_MODE_SWITCH),
      relaunch: relaunchApp,
      // Dieselben Werkzeuge am MCP-Endpunkt unter `/mcp/extensions` (mcp-server/04) und im Prozess für die Schleife
      // von Ollama (ollama-integration/10).
      httpServer: extensionToolsHttpServer,
      inProcess: extensionToolsInProcess
    },
    // Die Kern-Erweiterungen sprechen ihre API v1 über ein Kanalpaar im Prozess (erweiterungen/19).
    coreConnection: coreConnectionIpc(() => new MessageChannelMain()),
    windows: (parts, headless = false) =>
      createWindows(
        electronWindowHost({ headless, host: parts.host, packaged: parts.appFiles.info().packaged, log: parts.log }),
        parts
      ),
    menus: electronMenuHost(platform.id),
    menu: installMenu,
    diagnostics: electronDiagnostics,
    pluginPorts: pluginPortsOn(platform.id, processList, mainEntry, platform, github, host === systemPlatform),
    logged: (log, environment = noEndpointVariables, appFiles, settings, localTools, prompts, programs, stored) => {
      // Die Entscheidung der Turns in der Sprache der App (cli-aufrufe/17); der Dienst entsteht nach diesen Teilen.
      const promptText = promptsOf(prompts)
      // Turns und Hintergrund-Sessions ohne Terminal bekommen die Variablen des MCP-Endpunkts (mcp-server/03, Q9),
      // aber kein Token je Session: Sie bekommen den Server `minimap` nicht (agenten-zugriff/15, `session-servers.ts`).
      const shared = { log, watcher, environment, stored, branches, promptText, accounts, programs }
      const accountAgent = claudeAgentsOn(platform, shared)
      const claude = accountAgent()
      const gemini = geminiProvider(platform, watcher, {
        environment,
        promptText,
        launch: (cli) => createCliCalls(cli, stored, branches, programs, platform)
      })
      // Eigene MCP-Server nur aus Minimaps Einstellungen (ollama-integration/11, G12); sie enden mit der App.
      const foreign = foreignServers(mcpClientsOn(platform), settings ? ollamaMcpServers(settings) : () => [])
      const ollama = ollamaParts(platform, appFiles, settings, localTools, foreign, promptText)
      return {
        accounts,
        agentProvider: claude,
        accountAgent,
        additionalProviders: [gemini, ollama.instance],
        ollama,
        localServers: localAgentEnd(ollama, foreign),
        // Die Werkzeugergebnisse an Claude (cli-aufrufe/42); die nativen Sessions entstehen erst danach.
        promptText,
        sessionPreferences: claude.preferences,
        dialog: electronDialog(windowOfPage),
        shell: electronShell,
        clipboard: electronClipboard(log)
      }
    }
  }
}

/**
 * Codex startet direkt im Terminal (`directTerminal`), unter macOS, Linux und Windows x64 (mehrere-konten/15). Unter Windows
 * auf anderen Prozessoren gibt es den Baustein nicht: Programmsuche und Job-Objekt kennen dort nur x64. Für die
 * Agenten-Turns der Inbox (`codexAgent`, agent-inbox/17) gilt dasselbe.
 */
export function directTerminalOn(
  platform: HostPlatform,
  mainEntry: string,
  arch: string = process.arch
): Pick<AppParts, 'directTerminal' | 'codexAgent'> {
  if (platform.id === 'win32' && arch !== 'x64') return {}
  return {
    directTerminal: (settings, calls, server) => codexTerminal(settings, calls, platform.id, server),
    codexAgent: (calls, promptText, appFiles) =>
      codexAgent(calls, platform.id, promptText, codexTurnPlace(appFiles, platform, mainEntry))
  }
}

/** Der Tray der App; unter Linux nur mit einem StatusNotifierWatcher am Session-DBus (app-rahmen/81). */
export function trayOn(system: PlatformId): AppTray {
  return appTray(system, system === 'linux' ? () => statusNotifierWatched() : undefined)
}

/**
 * Unter Windows laufen alle Terminals im PTY-Helfer (`adapters/node-pty/win32/`),
 * unter macOS und Linux im Hauptprozess, mit dem geteilten `ps` (`tree()`).
 */
export function ptyOn(system: PlatformId, processList: SharedProcessList): AppParts['pty'] {
  if (system === 'win32')
    return (log, appFiles) =>
      windowsPty(log, jobObjectAddon({ packaged: appFiles.info().packaged, bundled: appFiles.bundled }))
  return (log) => unixPty(log, undefined, undefined, processList)
}

/** Der Systemmonitor (systemmonitor/03) liest unter macOS und Linux dasselbe `ps` wie die Terminals, unter Windows nichts. */
/**
 * Die Ports, die nur Erweiterungen brauchen (`AppParts.pluginPorts`, erweiterungen/05). Kein Objekt im Ausdruck
 * von `AppParts`: So bleibt ein Port stehen dürfen, dessen Erweiterung herausgenommen ist (keine Prüfung auf
 * überzählige Felder); er bleibt im Kern wie seine Adapter.
 */
function pluginPortsOn(
  system: PlatformId,
  processList: SharedProcessList,
  mainEntry: string,
  platform: HostPlatform,
  github: GitHubClient,
  personal: boolean
) {
  return {
    // Die Werkzeuge „extensions“ der Erweiterungs-Entwicklung (erweiterungen/17, 32): Pipe, Dateien für `--mcp-config`
    // unter den Nutzerdaten und die Vorlage aus dem Typenpaket (erweiterungen/09).
    extensionTools: (appFiles: Pick<AppFiles, 'file' | 'info' | 'bundled'>) =>
      extensionToolsHost({
        folder: appFiles.file('extension-tools'),
        packaged: appFiles.info().packaged,
        system,
        execPath: process.execPath,
        entry: mainEntry,
        template: appFiles.bundled('packages', 'extension-api', 'template')
      }),
    // Index und Ansichten der Whiteboard-Bibliothek (whiteboards/06), Dateien aus `APP_FILES`.
    whiteboardProfile: (file: AppFiles['file'], log: Logger) => jsonWhiteboards(createAppData(file, log)),
    // Die Aufnahmen des Design-Studios (design-studio/14, erweiterungen/36).
    captureStore: studioCaptures,
    // Das Studio-Werkzeug `report_result` (design-studio/24): Pipe und Dateien für `--mcp-config`.
    studioTool: (appFiles: AppFiles) =>
      studioToolHost({
        folder: appFiles.file('studio-tool'),
        packaged: appFiles.info().packaged,
        system,
        execPath: process.execPath,
        entry: mainEntry
      }),
    pullRequestGit: createPullRequestGit(platform, github),
    ...(personal && { prPersonalGit: createPersonalGit(platform, () => github.login()) }),
    // Azure DevOps über `az` (azure-devops/02): mit einem Ersatz der Plattform (E2E) startet nie das echte Programm.
    ...azureCliPorts(system, personal ? {} : { program: () => undefined }),
    azureOrigin: originUrl(gitCliOn(platform)),
    processMetrics: electronProcessMetrics(system),
    systemProcesses: systemProcessesOn(system, processList),
    inboxJournal,
    inboxHost,
    inboxHttpServer,
    systemNotice: showSystemNotice,
    ...interactionPorts()
  }
}

/** Die Interaktionsseiten (agent-driven-interactions/02–04): Speicher, eigener Gast-Host. */
function interactionPorts() {
  type Proposals = (instance: string, proposal: GuestProposal) => void
  type Restore = (instance: string) => SavedGuestState | undefined
  type Network = {
    of(instance: string): Readonly<Record<string, NetworkResult>> | undefined
    released(instance: string): void
  }
  /**
   * Ein Gast-Host je Prozess, auch wenn die Erweiterung aus- und wieder angeht: Sein Vorrat an Partitionen merkt sich,
   * welche noch geleert wird, und gibt sie erst danach wieder aus. Vorschläge gehen an den App-Rahmen, der gerade läuft.
   */
  let guests: BrowserHost | undefined
  let current: Proposals = () => {}
  let currentCopies: GuestCopies | undefined
  let currentRestore: Restore = () => undefined
  let currentNetwork: Network | undefined
  return {
    interactionGuests(
      log: Pick<Logger, 'error'>,
      proposals: Proposals,
      copies?: GuestCopies,
      restored?: Restore,
      network?: Network
    ): BrowserHost {
      current = proposals
      currentCopies = copies
      currentRestore = restored ?? (() => undefined)
      currentNetwork = network
      guests ??= electronBrowserHost({
        log,
        policy: createInteractionPolicy({
          files: packageFiles,
          proxy: createDenyProxy(),
          proposals: (instance, proposal) => current(instance, proposal),
          restored: (instance) => currentRestore(instance),
          network: {
            of: (instance) => currentNetwork?.of(instance),
            released: (instance) => currentNetwork?.released(instance)
          },
          // Wie `proposals`: Nach einem Neustart der Erweiterung gilt der neue Zusammenbau.
          copies: {
            of: (instance) => currentCopies?.of(instance),
            shared: (instance) => currentCopies?.shared(instance),
            read: readFileCopy,
            released: (instance) => currentCopies?.released(instance)
          }
        })
      })
      return guests
    },
    interactionPackages: (appFiles: AppFiles) => interactionPackages(appFiles.file('interaction-packages')),
    interactionSnapshots: (appFiles: AppFiles) => frozenSnapshots(appFiles.file('interaction-packages')),
    interactionFileCopies: (appFiles: AppFiles) => interactionFileCopies(appFiles.file('interaction-packages')),
    interactionExportRenderer: electronExportRenderer,
    interactionExportFiles: () => exportFiles()
  }
}

export function systemProcessesOn(system: PlatformId, processList: SharedProcessList): SystemProcesses {
  return system === 'win32' ? noSystemProcesses : psSystemProcesses(processList)
}

/** Vor „bereit“: auch unter Linux ohne Display, kein Dock und kein gemeinsamer GPU-Cache. */
export function prepareAutopilotProcess() {
  app.dock?.hide()
  if (app.isReady()) return
  claimCache()
  app.disableHardwareAcceleration()
  app.commandLine.appendSwitch('disable-gpu-shader-disk-cache')
  if (systemPlatform.id === 'linux') app.commandLine.appendSwitch('ozone-platform', 'headless')
}

/** Die Hülle der App von Electron (architecture/64). */
export const hostShell: AppShell<AppIpcEvent> = electronAppShell
