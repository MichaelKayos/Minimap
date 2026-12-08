/** Anfragen, die zum Fenster und zur App gehören. */
import { app } from '../../../shared/contract/app'
import type { ClaudeCheckResult } from '../../../shared/claude-check'
import { checkClaude } from '../../claude-check'
import { chosenLanguage } from '../../language'
import { answerLeave } from '../../leave'
import { reportUiError } from '../../logger'
import { quitAnswerReceived } from '../../quit-question'
import type { ClaudeCli } from '../../ports/claude-cli'
import type { HostPlatform } from '../../ports/host-platform'
import { setSidebarCollapsed, sidebarCollapsed } from '../../sidebar-collapsed'
import { setSidebarWidth, sidebarWidth } from '../../sidebar-width'
import { showAppMenu } from '../../title-bar'
import { environmentOf, focusWindowOf, showStartWindow } from '../../windows'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'

export function routeApp(
  router: AppRouter,
  platform: Pick<HostPlatform, 'id' | 'findClaude' | 'claudeInstallCommand'>,
  cli: Pick<ClaudeCli, 'probeList' | 'probeAttach'>
): Disposable {
  let claudeCheck: Promise<ClaudeCheckResult> | undefined

  /**
   * Ein Erfolg gilt, bis die App beendet wird: Weitere Fenster prüfen nicht neu.
   * Nach einem Fehler prüft der nächste Aufruf wieder.
   */
  function checkClaudeOnce(): Promise<ClaudeCheckResult> {
    claudeCheck ??= checkClaude(platform, cli).then((result) => {
      if (!result.ok) claudeCheck = undefined
      return result
    })
    return claudeCheck
  }

  return disposeAll([
    router.handle(app.checkClaude, () => checkClaudeOnce()),
    router.handle(app.environment, (_input, sender) => environmentOf(sender)),
    router.handle(app.showStartPage, () => showStartWindow()),
    router.handle(app.language, () => chosenLanguage()),
    router.handle(app.sidebarWidth, () => sidebarWidth()),
    router.on(app.setSidebarWidth, (width) => setSidebarWidth(width)),
    router.handle(app.sidebarCollapsed, () => sidebarCollapsed()),
    router.on(app.setSidebarCollapsed, (collapsed) => setSidebarCollapsed(collapsed)),
    router.on(app.reportError, (report, sender) => reportUiError(sender, report)),
    router.on(app.answerLeave, ({ requestId, allowed }, sender) => answerLeave(requestId, allowed, sender)),
    router.on(app.focusWindow, (_input, sender) => focusWindowOf(sender)),
    router.on(app.showMenu, (point, sender) => showAppMenu(platform.id, sender, point)),
    router.on(app.answerQuit, ({ requestId, choice }, sender) => quitAnswerReceived(requestId, choice, sender))
  ])
}
