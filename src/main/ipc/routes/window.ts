/** Was die Handler über das fragende Fenster wissen müssen. */
import { sessions } from '../../../shared/contract/sessions'
import { Failed } from '../../../shared/failure'
import type { SessionProgress } from '../../../shared/session-progress'
import { messages } from '../../../shared/i18n/current'
import type { Page } from '../../ports/page'
import type { WindowRegistry } from '../../ports/window-registry'
import { publish } from '../../page/publish'

export function environmentPathIn(
  registry: Pick<WindowRegistry, 'environmentOf'>
): (contents: Pick<Page, 'id'>) => string {
  return (contents) => {
    const environment = registry.environmentOf(contents)
    if (!environment) throw new Failed('gone', messages().failures.common.noEnvironment)
    return environment.path
  }
}

export function reportSessionProgress(window: Page, progress: SessionProgress): void {
  if (Number.isSafeInteger(progress.requestId) && !window.isDestroyed()) {
    publish(window, sessions.progress, progress)
  }
}
