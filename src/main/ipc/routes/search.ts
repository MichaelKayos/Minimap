/** Anfragen des Bereichs Suche. */
import { search } from '../../../shared/contract/search'
import { startFileSearch, stopFileSearch } from '../../explorer/file-search'
import { windowRegistry } from '../../window-registry'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'

export function routeSearch(router: AppRouter): Disposable {
  return disposeAll([
    router.on(search.start, (searchId, sender) => {
      const environment = windowRegistry().environmentOf(sender)
      if (environment) startFileSearch(environment.path, searchId, sender)
    }),
    router.on(search.stop, (_input, sender) => stopFileSearch(sender))
  ])
}
