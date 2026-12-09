/** Anfragen des Bereichs Explorer. */
import { explorer } from '../../../shared/contract/explorer'
import { showEntryMenu } from '../../explorer/context-menu'
import { deleteEntries, removeEntry } from '../../explorer/delete'
import { showExplorerFolders } from '../../explorer/watch'
import { shellHost } from '../../system-host'
import { windowRegistry } from '../../window-registry'
import type { PlatformId } from '../../ports/host-platform'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'
import { environmentPathOf } from './window'

export function routeExplorer(router: AppRouter, host: PlatformId): Disposable {
  return disposeAll([
    router.on(explorer.showFolders, (folders, sender) => {
      const environment = windowRegistry().environmentOf(sender)
      if (environment) showExplorerFolders(environment.path, folders, sender)
    }),
    router.handle(explorer.showMenu, ({ path, canInsert, canOpenBeside, newSession, newSessionFiles = 1 }, sender) =>
      showEntryMenu(environmentPathOf(sender), path, { canInsert, canOpenBeside, newSession, newSessionFiles }, sender, host)
    ),
    router.handle(explorer.delete, ({ paths, permanent }, sender) =>
      deleteEntries(environmentPathOf(sender), paths, permanent, {
        trash: (path) => shellHost().trash(path),
        remove: removeEntry
      })
    )
  ])
}
