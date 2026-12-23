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

/** Nach einem await muss das Fenster noch offen und derselben Umgebung zugeordnet sein.
 * Auch ein Fenster ohne Umgebung kann seinen bisherigen Zustand behalten. */
export function windowStillIn(
  registry: Pick<WindowRegistry, 'environmentOf'>,
  page: WindowConnection,
  expected: AbsolutePath | undefined
): boolean {
  return !page.isClosed() && registry.environmentOf(page)?.path === expected
}

export function reportSessionProgress(window: WindowConnection, progress: SessionProgress): void {
  if (Number.isSafeInteger(progress.requestId)) publish(window, sessions.progress, progress)
}
