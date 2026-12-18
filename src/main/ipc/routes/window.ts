/** Was die Handler über das fragende Fenster wissen müssen. */
import type { AbsolutePath } from '../../../shared/brands'
import { sessions } from '../../../shared/contract/sessions'
import { Failed } from '../../../shared/failure'
import type { SessionProgress } from '../../../shared/session-progress'
import { messages } from '../../../shared/i18n/current'
import type { WindowConnection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import { publish } from '../../page/publish'

export function environmentPathIn(
  registry: Pick<WindowRegistry, 'environmentOf'>
): (contents: Pick<WindowConnection, 'id'>) => AbsolutePath {
  return (contents) => {
    const environment = registry.environmentOf(contents)
    if (!environment) throw new Failed('gone', messages().failures.common.noEnvironment)
    return environment.path
  }
}

export function reportSessionProgress(window: WindowConnection, progress: SessionProgress): void {
  if (Number.isSafeInteger(progress.requestId)) publish(window, sessions.progress, progress)
}
