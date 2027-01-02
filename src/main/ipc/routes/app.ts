/** Anfragen, die zum Fenster und zur App gehören. */
import { app } from '../../../shared/contract/app'
import type { ClaudeStatusKeeper, ProviderStatusKeeper } from '../../claude-check'
import type { AppLanguage } from '../../i18n'
import {
  LINKS_PER_WINDOW,
  missingFiles,
  missingPaths,
  openOutside,
  UI_ERRORS_PER_WINDOW,
  type LayoutStore,
  type LayoutWriter,
  type RightSidebarStore,
  type WorkspaceLibraryStore,
  type Leave
} from '../../windows'
import { uiErrorReporter, type FolderLog, type StartReporter } from '../../diagnostics'
import type { Quit } from '../../quit'
import type { SwitchOff } from '../plugins/switch-off'
import type { FailureReason } from '../../../shared/plugins/failure'
import type { WindowConnection } from '../../ports/connection'
import type { ShellHost } from '../../ports/host-shell'
import type { AppCommands } from '../../ports/menu-host'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import { WindowPart, type ConnectionScopes } from '../../page/connection-scope'
import type { EnvironmentFiles } from '../../ports/environment-files'
import { routeOperationStreams, type AgentOperationParts } from './agent-operations'
import { routeView } from './view'

/**
 * Was nur die Fenster von Electron können: die Startseite öffnen und das
 * App-Menü zeigen. Kommt aus `app/compose.ts` (`windows.ts`); die Routen
 * importieren `windows.ts` nicht (architecture/61).
 */
export interface AppWindowShell {
  showStartPage(): void
  showMenu(page: WindowConnection, point: { x: number; y: number }): void
}

/** Was die Routen der App brauchen. Kommt aus dem Zusammenbau (`app/compose.ts`). */
export interface AppRouteDependencies {
  claude: Pick<ClaudeStatusKeeper, 'status' | 'recheck'>
  providersStatus: Pick<ProviderStatusKeeper, 'status' | 'recheck'>
  windows: AppWindowShell
  /** Befehle des App-Menüs aus der Suche (suche/02). */
  commands: AppCommands
  registry: Pick<WindowRegistry, 'environmentOf' | 'focusPage' | 'reportView' | 'answerSteering' | 'answerShownFiles'>
  /** Die Grenzen je Fenster (`page/connection-scope.ts`). */
  scopes: Pick<ConnectionScopes, 'rateLimitPerConnection' | 'scopeOf'>
  shell: Pick<ShellHost, 'openUrl'>
  /** Das Tor der Agenten-API, wie ein Fenster es fragt (agenten-zugriff/43). */
  agentGate: AgentOperationParts['gate']
  /** Die Rückfragen mit ihrem Zustand aus dem Zusammenbau (architecture/94). */
  leave: Pick<Leave, 'answerLeave' | 'answerUnsaved' | 'checkingLeave'>
  quit: Pick<Quit, 'quitAnswerReceived' | 'quitQuestionShown'>
  /** Die Rückfragen vor dem Abschalten einer Kern-Erweiterung (erweiterungen/08). */
  switchOff: Pick<SwitchOff, 'panesAnswered'>
  switchPlugin: ReturnType<typeof import('../plugins/plugin-service').createPluginCommands>['switchPlugin']
  coreLifecycle: import('../plugins/plugin-service').PluginService['read']['coreLifecycle']
  /** Die Kern-Erweiterungen, deren Start fehlschlug (`switchMainPlugins`, erweiterungen/07). */
  plugins: { failures(): ReadonlyMap<string, FailureReason> }
  language: Pick<AppLanguage, 'chosenLanguage' | 'setLanguageSetting'>
  /** Die Anordnung je Umgebung (app-rahmen/43). */
  layouts: LayoutStore
  /** Die Wahl der rechten Seitenleiste je Umgebung (native-agent-sessions/53, D50). */
  rightSidebars: Pick<RightSidebarStore, 'remembered' | 'remember'>
  workspaceLibrary: WorkspaceLibraryStore
  /** Ob die Dateien einer gemerkten Anordnung noch da sind. */
  files: Pick<EnvironmentFiles, 'kind'>
  /** Das Protokoll des Prozesses; dort landen auch die Fehler der Oberfläche (A15). */
  log: Pick<FolderLog, 'error' | 'info' | 'uiError'>
  /** Schreibt die Zeile `start` (performance/03). */
  startReport: Pick<StartReporter, 'rendered'>
  /** Ob das Symbol im Statusbereich steht (app-rahmen/81). */
  tray: { available(): boolean }
}

export function routeApp(router: AppRouter, dependencies: AppRouteDependencies): Disposable {
  const { claude, windows, registry, shell, language } = dependencies
  // Gedrosselt je Fenster: Eine Schleife in der Seite öffnet sonst unzählige Tabs (Nachlauf 01).
  const linksOf = dependencies.scopes.rateLimitPerConnection(LINKS_PER_WINDOW.limit, LINKS_PER_WINDOW.windowMs)
  const errorsOf = dependencies.scopes.rateLimitPerConnection(UI_ERRORS_PER_WINDOW.limit, UI_ERRORS_PER_WINDOW.windowMs)
  const reportUiError = uiErrorReporter(dependencies.log)
  // Je Fenster ein Schreiber; schließt das Fenster, schreibt er, was noch wartet.
  const layoutWriters = new WindowPart<LayoutWriter>()
  const { layouts, files, workspaceLibrary } = dependencies
  // Was das Fenster zeigt (agenten-zugriff/05): ein eigener Bereich des Vertrags, aber eine Sache des Fensters.
  const operations = { gate: dependencies.agentGate, registry, scopeOf: dependencies.scopes.scopeOf }
  const view = routeView(
    router,
    {
      changed: (sender, report) => registry.reportView(sender, report),
      steered: (sender, answer) => registry.answerSteering(sender, answer),
      answered: (sender, answer) => registry.answerShownFiles?.(sender, answer)
    },
    operations
  )
  const streams = routeOperationStreams(router, operations)

  /** Der Systemfehler kann die Adresse enthalten, auch bei einer späteren Ablehnung. */
  async function openInBrowser(address: string): Promise<void> {
    try {
      await shell.openUrl(address)
    } catch {
      dependencies.log.error('Link im Browser öffnen', new Error())
    }
  }

  const area = router.area(app, {
    claudeStatus: () => claude.status(),
    recheckClaude: () => claude.recheck(),
    providersStatus: () => dependencies.providersStatus.status(),
    recheckProviders: () => dependencies.providersStatus.recheck(),
    environment: (_input, sender) => registry.environmentOf(sender),
    showStartPage: () => windows.showStartPage(),
    trayAvailable: () => dependencies.tray.available(),
    language: () => language.chosenLanguage(),
    setLanguage: (setting) => language.setLanguageSetting(setting),
    layout: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return 'unavailable'
      const scope = dependencies.scopes.scopeOf(sender)
      const remembered = layouts.remembered(environment.path)
      if (!remembered || remembered === 'unavailable') return remembered
      const references = await missingFiles(files, environment.path, remembered.tabs)
      if (!scope.alive || registry.environmentOf(sender)?.path !== environment.path) return 'unavailable'
      return { ...remembered, ...references }
    },
    // Der Pfad kommt aus dem Fenster: Ein Projekt sieht nie die Wahl eines anderen.
    rightSidebar: (_input, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? dependencies.rightSidebars.remembered(environment.path) : null
    },
    setRightSidebar: (content, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) dependencies.rightSidebars.remember(environment.path, content)
    },
    workspaceLibrary: (_input, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? workspaceLibrary.read(environment.path) : { ok: false, reason: 'no-environment' }
    },
    changeWorkspace: (change, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? workspaceLibrary.change(environment.path, change) : { ok: false, reason: 'no-environment' }
    },
    missingFiles: (paths, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? missingPaths(files, environment.path, paths) : [...paths]
    },
    setLayout: (input, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return 'failed'
      const writer = layoutWriters.of(dependencies.scopes.scopeOf(sender), () => layouts.writer())
      return input && 'ifStored' in input
        ? writer.set(environment.path, input.layout, input.ifStored)
        : writer.set(environment.path, input)
    },
    reportError: (report, sender) => reportUiError(errorsOf(sender), report),
    reportStart: (report, sender) => dependencies.startReport.rendered(sender.pageId, report),
    checkingLeave: ({ requestId }, sender) => dependencies.leave.checkingLeave(requestId, sender),
    answerLeave: ({ requestId, allowed, drafts }, sender) =>
      dependencies.leave.answerLeave(requestId, allowed, sender, drafts),
    answerUnsaved: ({ requestId, unsaved }, sender) => dependencies.leave.answerUnsaved(requestId, unsaved, sender),
    openExternal: ({ url }, sender) =>
      openOutside(
        url,
        (address) => void openInBrowser(address),
        () => linksOf(sender).take(Date.now()).allowed
      ),
    switchPlugin: dependencies.switchPlugin,
    pluginLifecycle: () => dependencies.coreLifecycle(),
    pluginFailures: () => [...dependencies.plugins.failures()].map(([id, reason]) => ({ id, reason })),
    answerPluginLeaving: ({ requestId, allowed }, sender) =>
      dependencies.switchOff.panesAnswered(requestId, allowed, sender),
    focusWindow: (_input, sender) => registry.focusPage(sender.pageId),
    showMenu: (point, sender) => windows.showMenu(sender, point),
    runCommand: (id, sender) => dependencies.commands.run(sender, id),
    recording: () => dependencies.commands.recording(),
    quitQuestionShown: ({ requestId }, sender) => dependencies.quit.quitQuestionShown(requestId, sender),
    answerQuit: ({ requestId, choice, sandboxes }, sender) =>
      dependencies.quit.quitAnswerReceived(requestId, choice, sender, sandboxes)
  })
  return {
    dispose: () => {
      area.dispose()
      view.dispose()
      streams.dispose()
    }
  }
}
