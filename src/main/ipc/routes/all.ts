/** Alle Routen der App an einer Stelle. Der Test `coverage.test.ts` prüft diese Liste gegen den Vertrag. */
import type { AppFiles } from '../../host/app-files'
import type { AutoSave } from '../../explorer/auto-save'
import type { ClaudeReady } from '../../claude-check/claude-ready'
import type { ClaudeStatusKeeper } from '../../claude-check/claude-status'
import type { AppLanguage } from '../../i18n/language'
import type { EnvironmentOpener } from '../../environment/open-environment'
import type { AppData } from '../../ports/app-data'
import type { ClaudeCli } from '../../ports/claude-cli'
import type { ClaudeData } from '../../ports/claude-data'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { FileWatcher } from '../../ports/file-watcher'
import type { GitFiles } from '../../ports/git-files'
import type { HostPlatform } from '../../ports/host-platform'
import type { MenuHost } from '../../ports/menu-host'
import type { FolderLog } from '../../diagnostics/logger'
import type { StartReporter } from '../../diagnostics/start-report'
import type { PtyPort } from '../../ports/pty'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Sessions } from '../../sessions'
import type { SidebarCollapsed } from '../../sidebar/sidebar-collapsed'
import type { SidebarTabs } from '../../sidebar/sidebar-tabs'
import type { SidebarWidth } from '../../sidebar/sidebar-width'
import type { SystemHost } from '../../host/system-host'
import type { BacklogSections } from '../../workflow/backlog-sections'
import type { BoardPreferencesStore } from '../../workflow/preferences'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { WindowScopes } from '../../page/window-scope'
import { routeApp, type AppWindowShell } from './app'
import { routeCanvas } from './canvas'
import { routeClipboard } from './clipboard'
import { disposeAll } from '../../lifecycle/dispose-all'
import { routeEnvironments } from './environments'
import { routeExplorer } from './explorer'
import { routeGit } from './git'
import { routeNewSession, type NewSessionRouteDependencies } from './new-session'
import { routePreview } from './preview'
import { routeSearch } from './search'
import { routeSessions, type SessionsDependencies } from './sessions'
import { routeSetup } from './setup'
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
  sessions: Omit<SessionsDependencies, 'list' | 'registry' | 'menus' | 'log'>
  windows: AppWindowShell
  gitFiles: GitFiles
  files: EnvironmentFiles
  /** Der Wächter der App (Port `FileWatcher`, technik/167). */
  watcher: FileWatcher
  registry: WindowRegistry
  /** Die Bereiche der Fenster, einmal im Zusammenbau gebaut (technik/156). */
  scopes: WindowScopes
  system: SystemHost
  /** Kontextmenüs (Port `MenuHost`, technik/169). */
  menus: MenuHost
  appData: AppData
  appFiles: AppFiles
  list: Sessions
  opener: EnvironmentOpener
  language: AppLanguage
  claudeReady: ClaudeReady
  autoSave: AutoSave
  sidebarWidth: SidebarWidth
  sidebarCollapsed: SidebarCollapsed
  sidebarTabs: SidebarTabs
  backlog: BacklogSections
  preferences: BoardPreferencesStore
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
    sessions,
    gitFiles,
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
      routeNewSession(router, { platform, cli, data, files, sessionIdOf, pty, appData, registry, scopeOf, log }),
      routeExplorer(router, {
        host,
        files,
        watcher,
        registry,
        system,
        menus: parts.menus,
        claudeReady: parts.claudeReady.ready,
        scopeOf,
        log
      }),
      routeGit(router, gitFiles, registry, scopeOf, log),
      routePreview(router, { host, files, registry, system, autoSave: parts.autoSave, scopeOf, log }),
      routeCanvas(router, files, registry, scopeOf, log),
      routeSearch(router, files, registry, scopeOf, log),
      routeWorkflow(router, {
        files,
        watcher,
        appData,
        appFiles,
        registry,
        backlog: parts.backlog,
        preferences: parts.preferences,
        scopeOf,
        log
      }),
      routeSetup(router, { files, appData, appFiles, registry, log }),
      routeTerminal(router, { platform, data, pty, sessions: list, registry, scopeOf, log }),
      routeSessions(router, { ...sessions, list, registry, menus: parts.menus, log })
    ],
    log
  )
}
