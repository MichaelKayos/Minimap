/**
 * Die echten Bausteine für `compose`: Plattform des laufenden Systems, CLI, Agent SDK,
 * Dateien von Claude Code und der Umgebung, der Wächter (chokidar), die Textsuche (ripgrep), PTY, App-Daten, Fenster, Menüs und
 * Aufzeichnung, Dialoge, Shell und Zwischenablage von Electron, dazu die Hülle der App (`hostShell`).
 * Nur hier werden Adapter für den Zusammenbau gewählt (architecture/92).
 */
import { realpath } from 'node:fs/promises'
import { join } from 'node:path'
import { safeStorage } from 'electron'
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
import { claudeCli } from '../adapters/claude-cli'
import { claudeProvider, claudeTurnSettings } from '../adapters/claude-provider'
import { geminiProvider } from '../adapters/gemini-provider'
import { nativeClaudeProvider } from '../adapters/claude-native'
import { accountQuotas } from '../adapters/quota'
import { nativeInventory } from '../adapters/node-files/native-inventory'
import { nativeExtensions } from '../adapters/extensions'
import { codexProvider } from '../adapters/electron/codex-provider'
import { checkoutOwners } from '../adapters/checkout-owners'
import { codexTerminal, resolveCodex } from '../adapters/codex/terminal'
import { electronAppShell } from '../adapters/electron/app-shell'
import { electronHostSpawn, extensionHostIpc } from '../adapters/electron/extension-host-port'
import { relaunchApp } from '../adapters/electron/relaunch'
import { electronBrowserHost } from '../adapters/electron/browser-host'
import { createSourcePolicy } from '../adapters/electron/guest-policy'
import { createDenyProxy } from '../adapters/electron/guest-proxy'
import { createInteractionStore } from '../adapters/app-data/interaction-store'
import { createInteractionPolicy } from '../adapters/electron/interaction-policy'
import { interactionPackages, packageFiles } from '../adapters/node-files/interaction-packages'
import { interactionsToolHost } from '../adapters/interactions-mcp/host'
import { electronClipboard } from '../adapters/electron/clipboard'
import { electronDialog } from '../adapters/electron/dialog'
import { electronDiagnostics } from '../adapters/electron/diagnostics'
import { electronProcessMetrics } from '../adapters/electron/process-metrics'
import { electronMenuHost } from '../adapters/electron/menus'
import { electronShell } from '../adapters/electron/shell'
import { electronWindowHost, windowOfPage } from '../adapters/electron/windows'
import { claudeData } from '../adapters/claude-data'
import { fileWatcher } from '../adapters/chokidar/file-watcher'
import { gitCliOn } from '../adapters/git-cli/git-cli'
import { nativeIndex } from '../adapters/git-cli/native-index'
import { nodeGitFiles } from '../adapters/node-files/git-files'
import { environmentFiles } from '../adapters/node-files/text-files'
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
import { nodeMcpHttpHost } from '../adapters/mcp-http/http-host'
import { nodeMcpTokenFile } from '../adapters/mcp-http/token-file'
import { mcpTokenPath } from './mcp-endpoint-parts'
import { noEndpointVariables, withAgentEnvironment } from '../mcp-endpoint'
import { studioToolHost } from '../adapters/studio-tool/host'
import { ripgrepTextSearch } from '../adapters/ripgrep/text-search'
import type { AppIpcEvent } from '../ipc/sender'
import { installMenu } from '../menu'
import type { AppShell } from '../ports/app-shell'
import type { AppData } from '../ports/app-data'
import type { BrowserHost } from '../ports/browser-host'
import type { AppTray } from '../ports/app-tray'
import type { Logger } from '../ports/logger'
import type { AppFiles } from '../host'
import type { GuestProposal } from '../../shared/interactions/guest-bridge'
import type { HostPlatform, PlatformId } from '../ports/host-platform'
import { createWindows } from '../windows'
import type { AppParts } from './compose'
import { envValue, readEnv } from '../../shared/env-catalog'
import { SAFE_MODE_SWITCH } from '../../shared/extension-api/host-process'

/**
 * `platform`: das System, nach dem sich CLI, Dateien von Claude Code und PTY
 * richten. Der E2E-Einstieg gibt einen Ersatz (`tests/fakes/platform.ts`).
 */
export function hostParts(host: HostPlatform = systemPlatform): AppParts {
  const platform = withRequiredGit(host)
  // Das Hauptbündel neben `extension-host.js`: Beim Entwickeln startet Electron damit die MCP-Prozesse (P1-9).
  const mainEntry = join(import.meta.dirname, 'index.js')
  const executable = (file?: string) => resolveCodex(platform.id, file)
  const processList = sharedProcessList(listProcesses)
  return {
    platform,
    // Der Katalog der Umgebungsvariablen (architecture/119): hier am Rand gelesen, `compose` schreibt die Befunde ins Protokoll.
    env: readEnv(process.env),
    fixedLanguage: () => envValue(process.env, 'MINIMAP_LANGUAGE'),
    resolveCodex: executable,
    ...directTerminalOn(platform, executable),
    ...(host === systemPlatform && {
      accountQuotas: (configured: () => string | undefined) => accountQuotas(platform, configured)
    }),
    imageNetwork,
    files: environmentFiles,
    browserHost: (log, consoleLine) =>
      electronBrowserHost({
        log,
        ...(consoleLine && { consoleLine }),
        policy: createSourcePolicy({ files: environmentFiles, proxy: createDenyProxy() })
      }),
    watcher: fileWatcher,
    textSearch: ripgrepTextSearch,
    appTray: trayOn(platform.id),
    gitFiles: nodeGitFiles,
    gitCli: gitCliOn(platform),
    setupShell: setupShellOn(platform),
    pty: ptyOn(platform.id, processList),
    appData: createAppData,
    eventJournal: (folder, log) => fileEventJournal({ folder, log }),
    // Der MCP-Endpunkt (mcp-server/03): ab Werk aus; die Token-Datei liegt unter den Nutzerdaten.
    mcpEndpoint: (appFiles) => ({ http: nodeMcpHttpHost(), tokenFile: nodeMcpTokenFile(mcpTokenPath(appFiles)) }),
    native: {
      inventory: nativeInventory(platform, environmentFiles),
      extensions: nativeExtensions(platform, environmentFiles),
      index: nativeIndex(platform),
      owners: (appFiles) => checkoutOwners(appFiles.file('checkout-writers'), nodeGitFiles),
      codex: (appFiles, owners, environment) =>
        codexProvider(platform.id, appFiles.file('codex'), appFiles.info().version, owners, environment),
      claude: (owners, environment = noEndpointVariables, interactions) =>
        nativeClaudeProvider(
          withAgentEnvironment(platform, environment),
          undefined,
          environmentFiles,
          owners,
          interactions
        )
    },
    workflowHttp,
    workflowCipher: electronWorkflowCipher(safeStorage, platform.id),
    // Der Erweiterungs-Host-Prozess (erweiterungen/12): gebaut neben `index.js` (`mainInputs` in
    // `electron.vite.config.ts`); `--safe-mode` startet ohne ihn (Q23).
    extensionHost: {
      ipc: extensionHostIpc(electronHostSpawn(join(import.meta.dirname, 'extension-host.js'))),
      safeMode: process.argv.includes(SAFE_MODE_SWITCH),
      relaunch: relaunchApp,
      // Dieselben Werkzeuge am MCP-Endpunkt unter `/mcp/extensions` (mcp-server/04).
      httpServer: extensionToolsHttpServer,
      // Die Werkzeuge „extensions“ für Agenten (erweiterungen/17): Pipe, Dateien für `--mcp-config` unter den
      // Nutzerdaten und die Vorlage aus dem Typenpaket (erweiterungen/09).
      tools: (appFiles) =>
        extensionToolsHost({
          folder: appFiles.file('extension-tools'),
          packaged: appFiles.info().packaged,
          system: platform.id,
          execPath: process.execPath,
          entry: mainEntry,
          template: appFiles.bundled('packages', 'extension-api', 'template')
        })
    },
    windows: (parts) =>
      createWindows(
        electronWindowHost({ host: parts.host, packaged: parts.appFiles.info().packaged, log: parts.log }),
        parts
      ),
    menus: electronMenuHost(platform.id),
    menu: installMenu,
    diagnostics: electronDiagnostics,
    pluginPorts: pluginPortsOn(platform.id, processList, mainEntry),
    // Die Quellpolicy der Gäste (S9): eigenes Schema für Projekt-HTML, abweisender Proxy (design-studio/11).
    captureStore: studioCaptures,
    // Das Studio-Werkzeug `report_result` (design-studio/24): Pipe und Dateien für `--mcp-config`.
    studioTool: (appFiles) =>
      studioToolHost({
        folder: appFiles.file('studio-tool'),
        packaged: appFiles.info().packaged,
        system: platform.id,
        execPath: process.execPath,
        entry: mainEntry
      }),
    logged: (log, environment = noEndpointVariables) => {
      const data = claudeData(platform, log, fileWatcher)
      // Turns und Hintergrund-Sessions ohne Terminal bekommen die Variablen des MCP-Endpunkts (mcp-server/03, Q9).
      const agents = withAgentEnvironment(platform, environment)
      const claude = claudeProvider(agents, claudeCli(agents), data, claudeTurnSettings(platform))
      const gemini = geminiProvider(platform, fileWatcher, { environment })
      return {
        agentProvider: claude,
        additionalProviders: [gemini],
        sessionPreferences: data,
        dialog: electronDialog(windowOfPage),
        shell: electronShell,
        clipboard: electronClipboard(log)
      }
    }
  }
}

/** Unter Windows x64 startet Codex direkt im Terminal (`directTerminal`), sonst gibt es den Baustein nicht. */
export function directTerminalOn(
  platform: HostPlatform,
  executable: NonNullable<AppParts['resolveCodex']>,
  arch: string = process.arch
): Pick<AppParts, 'directTerminal'> {
  if (platform.id !== 'win32' || arch !== 'x64') return {}
  return { directTerminal: (settings) => codexTerminal(settings, executable, () => platform.shellTerminal().env) }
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
function pluginPortsOn(system: PlatformId, processList: SharedProcessList, mainEntry: string) {
  return {
    processMetrics: electronProcessMetrics(),
    systemProcesses: systemProcessesOn(system, processList),
    inboxJournal,
    inboxHost,
    inboxHttpServer,
    systemNotice: showSystemNotice,
    ...interactionPorts(system, mainEntry)
  }
}

/** Die Interaktionsseiten (agent-driven-interactions/02–04): Speicher, eigener Gast-Host, eigene Pipe. */
function interactionPorts(system: PlatformId, mainEntry: string) {
  type Proposals = (instance: string, proposal: GuestProposal) => void
  /**
   * Ein Gast-Host je Prozess, auch wenn die Erweiterung aus- und wieder angeht: Sein Vorrat an Partitionen merkt sich,
   * welche noch geleert wird, und gibt sie erst danach wieder aus. Vorschläge gehen an den App-Rahmen, der gerade läuft.
   */
  let guests: BrowserHost | undefined
  let current: Proposals = () => {}
  return {
    interactionStore: (appData: AppData, sameEnvironment: (stored: string, asked: string) => boolean) =>
      createInteractionStore(appData, Date.now, sameEnvironment),
    canonicalPath: (path: string) => realpath(path).catch(() => undefined),
    interactionGuests(log: Pick<Logger, 'error'>, proposals: Proposals): BrowserHost {
      current = proposals
      guests ??= electronBrowserHost({
        log,
        policy: createInteractionPolicy({
          files: packageFiles,
          proxy: createDenyProxy(),
          proposals: (instance, proposal) => current(instance, proposal)
        })
      })
      return guests
    },
    interactionPackages: (appFiles: AppFiles) => interactionPackages(appFiles.file('interaction-packages')),
    interactionsTool: (appFiles: AppFiles) =>
      interactionsToolHost({
        folder: appFiles.file('interactions-tool'),
        packaged: appFiles.info().packaged,
        system,
        execPath: process.execPath,
        entry: mainEntry
      })
  }
}

export function systemProcessesOn(system: PlatformId, processList: SharedProcessList): SystemProcesses {
  return system === 'win32' ? noSystemProcesses : psSystemProcesses(processList)
}

/** Die Hülle der App von Electron (architecture/64). */
export const hostShell: AppShell<AppIpcEvent> = electronAppShell
