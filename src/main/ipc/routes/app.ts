/** Anfragen, die zum Fenster und zur App gehören. */
import { app } from '../../../shared/contract/app'
import type { ClaudeStatusKeeper } from '../../claude-check'
import type { AppLanguage } from '../../i18n'
import {
  LINKS_PER_WINDOW,
  missingFiles,
  missingPaths,
  openOutside,
  UI_ERRORS_PER_WINDOW,
  type LayoutStore,
  type LayoutWriter,
  type Leave
} from '../../windows'
import { uiErrorReporter, type FolderLog, type StartReporter } from '../../diagnostics'
import type { Quit } from '../../quit'
import type { Page } from '../../ports/page'
import type { ShellHost } from '../../ports/host-shell'
import type { WindowRegistry } from '../../ports/window-registry'
import type { SidebarCollapsed, SidebarWidth, SidebarTabs } from '../../sidebar'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import { WindowPart, type WindowScopes } from '../../page/window-scope'
import type { EnvironmentFiles } from '../../ports/environment-files'

/**
 * Was nur die Fenster von Electron können: die Startseite öffnen und das
 * App-Menü zeigen. Kommt aus `app/compose.ts` (`windows.ts`); die Routen
 * importieren `windows.ts` nicht (technik/118).
 */
export interface AppWindowShell {
  showStartPage(): void
  showMenu(page: Page, point: { x: number; y: number }): void
}

/** Was die Routen der App brauchen. Kommt aus dem Zusammenbau (`app/compose.ts`). */
export interface AppRouteDependencies {
  claude: Pick<ClaudeStatusKeeper, 'status' | 'recheck'>
  windows: AppWindowShell
  registry: Pick<WindowRegistry, 'environmentOf' | 'focusPage'>
  /** Die Grenzen je Fenster (`page/window-scope.ts`). */
  scopes: Pick<WindowScopes, 'rateLimitPerPage' | 'scopeOf'>
  shell: Pick<ShellHost, 'openUrl'>
  /** Die Rückfragen mit ihrem Zustand aus dem Zusammenbau (technik/170). */
  leave: Pick<Leave, 'answerLeave'>
  quit: Pick<Quit, 'quitAnswerReceived'>
  language: Pick<AppLanguage, 'chosenLanguage'>
  sidebarWidth: SidebarWidth
  sidebarCollapsed: Pick<SidebarCollapsed, 'sidebarCollapsed' | 'setSidebarCollapsed'>
  sidebarTabs: SidebarTabs
  /** Die Anordnung je Umgebung (app-rahmen/43). */
  layouts: LayoutStore
  /** Ob die Dateien einer gemerkten Anordnung noch da sind. */
  files: Pick<EnvironmentFiles, 'kind'>
  /** Das Protokoll des Prozesses; dort landen auch die Fehler der Oberfläche (A15). */
  log: Pick<FolderLog, 'error' | 'info' | 'uiError'>
  /** Schreibt die Zeile `start` (technik/151). */
  startReport: Pick<StartReporter, 'rendered'>
}

export function routeApp(router: AppRouter, dependencies: AppRouteDependencies): Disposable {
  const { claude, windows, registry, shell, language, sidebarWidth, sidebarCollapsed, sidebarTabs } = dependencies
  // Gedrosselt je Fenster: Eine Schleife in der Seite öffnet sonst unzählige Tabs (Nachlauf 01).
  const linksOf = dependencies.scopes.rateLimitPerPage(LINKS_PER_WINDOW.limit, LINKS_PER_WINDOW.windowMs)
  const errorsOf = dependencies.scopes.rateLimitPerPage(UI_ERRORS_PER_WINDOW.limit, UI_ERRORS_PER_WINDOW.windowMs)
  const reportUiError = uiErrorReporter(dependencies.log)
  // Je Fenster ein Schreiber; schließt das Fenster, schreibt er, was noch wartet.
  const layoutWriters = new WindowPart<LayoutWriter>()
  const { layouts, files } = dependencies

  return router.area(app, {
    claudeStatus: () => claude.status(),
    recheckClaude: () => claude.recheck(),
    environment: (_input, sender) => registry.environmentOf(sender),
    showStartPage: () => windows.showStartPage(),
    language: () => language.chosenLanguage(),
    sidebarWidth: () => sidebarWidth.sidebarWidth() ?? null,
    setSidebarWidth: (width) => sidebarWidth.setSidebarWidth(width),
    sidebarCollapsed: () => sidebarCollapsed.sidebarCollapsed(),
    setSidebarCollapsed: (collapsed) => sidebarCollapsed.setSidebarCollapsed(collapsed),
    sidebarTabs: () => sidebarTabs.sidebarTabs(),
    setSidebarTab: ({ folder, tab }) => sidebarTabs.setSidebarTab(folder, tab),
    layout: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      const layout = environment && layouts.remembered(environment.path)
      return environment && layout ? { layout, missing: await missingFiles(files, environment.path, layout) } : null
    },
    missingFiles: (paths, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? missingPaths(files, environment.path, paths) : [...paths]
    },
    setLayout: (layout, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment)
        layoutWriters.of(dependencies.scopes.scopeOf(sender), () => layouts.writer()).set(environment.path, layout)
    },
    reportError: (report, sender) => reportUiError(errorsOf(sender), report),
    reportStart: (report, sender) => dependencies.startReport.rendered(sender.id, report),
    answerLeave: ({ requestId, allowed }, sender) => dependencies.leave.answerLeave(requestId, allowed, sender),
    openExternal: ({ url }, sender) =>
      openOutside(
        url,
        (address) => void shell.openUrl(address),
        () => linksOf(sender).take(Date.now()).allowed
      ),
    focusWindow: (_input, sender) => registry.focusPage(sender.id),
    showMenu: (point, sender) => windows.showMenu(sender, point),
    answerQuit: ({ requestId, choice }, sender) => dependencies.quit.quitAnswerReceived(requestId, choice, sender)
  })
}
