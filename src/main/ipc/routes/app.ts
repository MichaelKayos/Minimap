/** Anfragen, die zum Fenster und zur App gehören. */
import { app } from '../../../shared/contract/app'
import type { ClaudeCheckResult } from '../../../shared/claude-check'
import { checkClaude } from '../../claude-check'
import { chosenLanguage } from '../../language'
import { answerLeave } from '../../leave'
import { reportUiError } from '../../logger'
import { quitAnswerReceived } from '../../quit-question'
import { rateLimitPer } from '../../rate-limit'
import type { ClaudeCli } from '../../ports/claude-cli'
import type { HostPlatform } from '../../ports/host-platform'
import { setSidebarWidth, sidebarWidth } from '../../sidebar-width'
import { shellHost } from '../../system-host'
import { LINKS_PER_WINDOW, openOutside } from '../../window-guards'
import { environmentOf, focusPage, showStartWindow } from '../../windows'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'

export function routeApp(
  router: AppRouter,
  platform: Pick<HostPlatform, 'findClaude' | 'claudeInstallCommand'>,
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

  // Gedrosselt je Fenster: Eine Schleife in der Seite öffnet sonst unzählige Tabs (Nachlauf 01).
  const linksOf = rateLimitPer<object>(LINKS_PER_WINDOW.limit, LINKS_PER_WINDOW.windowMs)

  return disposeAll([
    router.handle(app.checkClaude, () => checkClaudeOnce()),
    router.handle(app.environment, (_input, sender) => environmentOf(sender)),
    router.handle(app.showStartPage, () => showStartWindow()),
    router.handle(app.language, () => chosenLanguage()),
    router.handle(app.sidebarWidth, () => sidebarWidth() ?? null),
    router.on(app.setSidebarWidth, (width) => setSidebarWidth(width)),
    router.on(app.reportError, (report, sender) => reportUiError(sender, report)),
    router.on(app.answerLeave, ({ requestId, allowed }, sender) => answerLeave(requestId, allowed, sender)),
    router.on(app.openExternal, ({ url }, sender) =>
      openOutside(url, (address) => void shellHost().openUrl(address), () => linksOf(sender).take(Date.now()).allowed)
    ),
    router.on(app.focusWindow, (_input, sender) => focusPage(sender)),
    router.on(app.answerQuit, ({ requestId, choice }, sender) => quitAnswerReceived(requestId, choice, sender))
  ])
}
