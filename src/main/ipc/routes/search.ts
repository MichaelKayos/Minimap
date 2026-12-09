/** Anfragen des Bereichs Suche. */
import { search } from '../../../shared/contract/search'
import { startFileSearch, stopFileSearch } from '../../explorer/file-search'
import type { WindowRegistry } from '../../ports/window-registry'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { Logger } from '../../ports/logger'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { ScopeOf } from '../../page/window-scope'
import { disposeAll } from '../../lifecycle/dispose-all'

export function routeSearch(
  router: AppRouter,
  files: EnvironmentFiles,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf,
  log: Pick<Logger, 'error'>
): Disposable {
  return disposeAll(
    [
      router.on(search.start, (searchId, sender) => {
        const environment = registry.environmentOf(sender)
        if (environment) startFileSearch(files, environment.path, searchId, sender, scopeOf, log)
      }),
      router.on(search.stop, (_input, sender) => stopFileSearch(sender, scopeOf))
    ],
    log
  )
}
