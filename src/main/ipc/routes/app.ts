/** Anfragen, die zum Fenster und zur App gehören. */
import { app } from '../../../shared/contract/app'
import type { ClaudeStatusKeeper } from '../../claude-status'
import { chosenLanguage } from '../../language'
import { answerLeave } from '../../leave'
import { reportUiError } from '../../logger'
import { quitAnswerReceived } from '../../quit-question'
import type { Page } from '../../ports/page'
import { setSidebarCollapsed, sidebarCollapsed } from '../../sidebar-collapsed'
import { setSidebarWidth, sidebarWidth } from '../../sidebar-width'
import { setSidebarTab, sidebarTabs } from '../../sidebar-tabs'
import { shellHost } from '../../system-host'
import { LINKS_PER_WINDOW, openOutside, UI_ERRORS_PER_WINDOW } from '../../window-guards'
import { windowRegistry } from '../../window-registry'
import type { AppRouter } from '../sender'
import { rateLimitPerPage, type Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'

/**
 * Was nur die Fenster von Electron können: die Startseite öffnen und das
 * App-Menü zeigen. Kommt aus `app/compose.ts` (`windows.ts`); die Routen
 * importieren `windows.ts` nicht (technik/118).
 */
export interface AppWindowShell {
  showStartPage(): void
  showMenu(page: Page, point: { x: number; y: number }): void
}

export function routeApp(
  router: AppRouter,
  claude: Pick<ClaudeStatusKeeper, 'status' | 'recheck'>,
  shell: AppWindowShell
): Disposable {
  // Gedrosselt je Fenster: Eine Schleife in der Seite öffnet sonst unzählige Tabs (Nachlauf 01).
  const linksOf = rateLimitPerPage(LINKS_PER_WINDOW.limit, LINKS_PER_WINDOW.windowMs)
  const errorsOf = rateLimitPerPage(UI_ERRORS_PER_WINDOW.limit, UI_ERRORS_PER_WINDOW.windowMs)

  return disposeAll([
    router.handle(app.claudeStatus, () => claude.status()),
    router.handle(app.recheckClaude, () => claude.recheck()),
    router.handle(app.environment, (_input, sender) => windowRegistry().environmentOf(sender)),
    router.handle(app.showStartPage, () => shell.showStartPage()),
    router.handle(app.language, () => chosenLanguage()),
    router.handle(app.sidebarWidth, () => sidebarWidth() ?? null),
    router.on(app.setSidebarWidth, (width) => setSidebarWidth(width)),
    router.handle(app.sidebarCollapsed, () => sidebarCollapsed()),
    router.on(app.setSidebarCollapsed, (collapsed) => setSidebarCollapsed(collapsed)),
    router.handle(app.sidebarTabs, () => sidebarTabs()),
    router.on(app.setSidebarTab, ({ folder, tab }) => setSidebarTab(folder, tab)),
    router.on(app.reportError, (report, sender) => reportUiError(errorsOf(sender), report)),
    router.on(app.answerLeave, ({ requestId, allowed }, sender) => answerLeave(requestId, allowed, sender)),
    router.on(app.openExternal, ({ url }, sender) =>
      openOutside(url, (address) => void shellHost().openUrl(address), () => linksOf(sender).take(Date.now()).allowed)
    ),
    router.on(app.focusWindow, (_input, sender) => windowRegistry().focusPage(sender.id)),
    router.on(app.showMenu, (point, sender) => shell.showMenu(sender, point)),
    router.on(app.answerQuit, ({ requestId, choice }, sender) => quitAnswerReceived(requestId, choice, sender))
  ])
}
