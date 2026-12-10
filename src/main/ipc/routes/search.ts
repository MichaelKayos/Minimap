/** Anfragen des Bereichs Suche. */
import { search } from '../../../shared/contract/search'
import type { FileSearch } from '../../explorer'
import type { WindowRegistry } from '../../ports/window-registry'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { Logger } from '../../ports/logger'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { ScopeOf } from '../../page/window-scope'

export function routeSearch(
  router: AppRouter,
  files: EnvironmentFiles,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf,
  log: Pick<Logger, 'error'>,
  searches: FileSearch
): Disposable {
  return router.area(search, {
    start: (searchId, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) searches.startFileSearch(files, environment.path, searchId, sender, scopeOf, log)
    },
    stop: (_input, sender) => searches.stopFileSearch(sender, scopeOf)
  })
}
