/** Anfragen des Bereichs Umgebungen. */
import { environments } from '../../../shared/contract/environments'
import type { EnvironmentOpener } from '../../environment/open-environment'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../page/window-scope'
import { disposeAll } from './dispose-all'

export function routeEnvironments(router: AppRouter, opener: EnvironmentOpener): Disposable {
  const {
    chooseEnvironment,
    chooseEnvironmentBeside,
    forgetRecentEnvironment,
    openRecentEnvironment,
    openRecentEnvironmentBeside,
    recentEnvironments,
    restoreRecentEnvironment
  } = opener
  return disposeAll([
    router.handle(environments.recent, () => recentEnvironments()),
    router.handle(environments.choose, (_input, sender) =>
      chooseEnvironment(sender)
    ),
    router.handle(environments.open, (path, sender) =>
      openRecentEnvironment(path, sender)
    ),
    router.handle(environments.openBeside, (path, sender) =>
      openRecentEnvironmentBeside(path, sender)
    ),
    router.handle(environments.chooseBeside, (_input, sender) =>
      chooseEnvironmentBeside(sender)
    ),
    router.handle(environments.forget, (path) => forgetRecentEnvironment(path)),
    router.handle(environments.restore, (entry) => restoreRecentEnvironment(entry))
  ])
}
