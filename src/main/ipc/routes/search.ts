/** Anfragen des Bereichs Suche. */
import { search } from '../../../shared/contract/search'
import { startFileSearch, stopFileSearch } from '../../explorer/file-search'
import type { WindowRegistry } from '../../ports/window-registry'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../page/window-scope'
import { disposeAll } from './dispose-all'

export function routeSearch(router: AppRouter, files: EnvironmentFiles, registry: Pick<WindowRegistry, 'environmentOf'>): Disposable {
  return disposeAll([
    router.on(search.start, (searchId, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) startFileSearch(files, environment.path, searchId, sender)
    }),
    router.on(search.stop, (_input, sender) => stopFileSearch(sender))
  ])
}
