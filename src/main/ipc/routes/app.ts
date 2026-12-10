/** Anfragen, die zum Fenster und zur App gehören. */
import { app } from '../../../shared/contract/app'
import type { ClaudeStatusKeeper } from '../../claude-check/claude-status'
import type { AppLanguage } from '../../i18n/language'
import { answerLeave } from '../../quit/leave'
import { uiErrorReporter, type FolderLog } from '../../diagnostics/logger'
import { quitAnswerReceived } from '../../quit/quit-question'
import type { StartReporter } from '../../diagnostics/start-report'
import type { Page } from '../../ports/page'
import type { ShellHost } from '../../ports/host-shell'
import type { WindowRegistry } from '../../ports/window-registry'
import type { SidebarCollapsed } from '../../sidebar/sidebar-collapsed'
import type { SidebarWidth } from '../../sidebar/sidebar-width'
import type { SidebarTabs } from '../../sidebar/sidebar-tabs'
import { LINKS_PER_WINDOW, openOutside, UI_ERRORS_PER_WINDOW } from '../../windows/window-guards'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import { WindowPart, type WindowScopes } from '../../page/window-scope'
import type { EnvironmentFiles } from '../../ports/environment-files'
import { missingFiles, missingPaths, type LayoutStore, type LayoutWriter } from '../../windows/layout-store'
import { disposeAll } from '../../lifecycle/dispose-all'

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

  return disposeAll(
    [
      router.handle(app.claudeStatus, () => claude.status()),
      router.handle(app.recheckClaude, () => claude.recheck()),
      router.handle(app.environment, (_input, sender) => registry.environmentOf(sender)),
      router.handle(app.showStartPage, () => windows.showStartPage()),
      router.handle(app.language, () => language.chosenLanguage()),
      router.handle(app.sidebarWidth, () => sidebarWidth.sidebarWidth() ?? null),
      router.on(app.setSidebarWidth, (width) => sidebarWidth.setSidebarWidth(width)),
      router.handle(app.sidebarCollapsed, () => sidebarCollapsed.sidebarCollapsed()),
      router.on(app.setSidebarCollapsed, (collapsed) => sidebarCollapsed.setSidebarCollapsed(collapsed)),
      router.handle(app.sidebarTabs, () => sidebarTabs.sidebarTabs()),
      router.on(app.setSidebarTab, ({ folder, tab }) => sidebarTabs.setSidebarTab(folder, tab)),
      router.handle(app.layout, async (_input, sender) => {
        const environment = registry.environmentOf(sender)
        const layout = environment && layouts.remembered(environment.path)
        return environment && layout ? { layout, missing: await missingFiles(files, environment.path, layout) } : null
      }),
      router.handle(app.missingFiles, (paths, sender) => {
        const environment = registry.environmentOf(sender)
        return environment ? missingPaths(files, environment.path, paths) : [...paths]
      }),
      router.on(app.setLayout, (layout, sender) => {
        const environment = registry.environmentOf(sender)
        if (environment)
          layoutWriters.of(dependencies.scopes.scopeOf(sender), () => layouts.writer()).set(environment.path, layout)
      }),
      router.on(app.reportError, (report, sender) => reportUiError(errorsOf(sender), report)),
      router.on(app.reportStart, (report, sender) => dependencies.startReport.rendered(sender.id, report)),
      router.on(app.answerLeave, ({ requestId, allowed }, sender) => answerLeave(requestId, allowed, sender)),
      router.on(app.openExternal, ({ url }, sender) =>
        openOutside(
          url,
          (address) => void shell.openUrl(address),
          () => linksOf(sender).take(Date.now()).allowed
        )
      ),
      router.on(app.focusWindow, (_input, sender) => registry.focusPage(sender.id)),
      router.on(app.showMenu, (point, sender) => windows.showMenu(sender, point)),
      router.on(app.answerQuit, ({ requestId, choice }, sender) => quitAnswerReceived(requestId, choice, sender))
    ],
    dependencies.log
  )
}
