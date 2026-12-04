/** Anfragen, die zum Fenster und zur App gehören. */
import { app } from '../../../shared/contract/app'
import type { ClaudeCheckResult } from '../../../shared/claude-check'
import { checkClaude } from '../../claude-check'
import { currentLanguage } from '../../language'
import { logUiError } from '../../logger'
import type { Platform } from '../../adapters/platform'
import { environmentOf, showStartWindow } from '../../windows'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'

export function routeApp(router: AppRouter, platform: Platform): Disposable {
  let claudeCheck: Promise<ClaudeCheckResult> | undefined

  /**
   * Ein Erfolg gilt, bis die App beendet wird: Weitere Fenster prüfen nicht neu.
   * Nach einem Fehler prüft der nächste Aufruf wieder.
   */
  function checkClaudeOnce(): Promise<ClaudeCheckResult> {
    claudeCheck ??= checkClaude(platform).then((result) => {
      if (!result.ok) claudeCheck = undefined
      return result
    })
    return claudeCheck
  }

  return disposeAll([
    router.handle(app.checkClaude, () => checkClaudeOnce()),
    router.handle(app.environment, (_input, sender) => environmentOf(sender)),
    router.handle(app.showStartPage, () => showStartWindow()),
    router.handle(app.language, () => currentLanguage()),
    router.on(app.reportError, (report) => logUiError(report))
  ])
}
