/** Anfragen des Bereichs Explorer. */
import { explorer } from '../../../shared/contract/explorer'
import { showEntryMenu } from '../../explorer/context-menu'
import { deleteEntries } from '../../explorer/delete'
import { showExplorerFolders } from '../../explorer/watch'
import type { SystemHost } from '../../host/system-host'
import type { WindowRegistry } from '../../ports/window-registry'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { FileWatcher } from '../../ports/file-watcher'
import type { Logger } from '../../ports/logger'
import type { PlatformId } from '../../ports/host-platform'
import type { MenuHost } from '../../ports/menu-host'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { ScopeOf } from '../../page/window-scope'
import { disposeAll } from '../../lifecycle/dispose-all'
import { environmentPathIn } from './window'

/** Was die Routen des Explorers brauchen. Kommt aus dem Zusammenbau (`app/compose.ts`). */
interface ExplorerParts {
  host: PlatformId
  files: EnvironmentFiles
  watcher: FileWatcher
  registry: Pick<WindowRegistry, 'environmentOf'>
  system: SystemHost
  menus: Pick<MenuHost, 'popup'>
  claudeReady(): boolean
  scopeOf: ScopeOf
  log: Pick<Logger, 'error'>
}

export function routeExplorer(router: AppRouter, parts: ExplorerParts): Disposable {
  const { files, registry, system } = parts
  const environmentPathOf = environmentPathIn(registry)
  return disposeAll(
    [
      router.on(explorer.showFolders, (folders, sender) => {
        const environment = registry.environmentOf(sender)
        if (environment)
          showExplorerFolders(files, environment.path, folders, sender, parts.scopeOf, parts.log, parts.watcher)
      }),
      router.on(explorer.showMenu, ({ path, canInsert, canOpenBeside, newSession, newSessionFiles = 1 }, sender) =>
        showEntryMenu(
          parts,
          environmentPathOf(sender),
          path,
          { canInsert, canOpenBeside, newSession, newSessionFiles },
          sender
        )
      ),
      router.handle(explorer.delete, ({ paths, permanent }, sender) =>
        deleteEntries(environmentPathOf(sender), paths, permanent, {
          trash: (path) => system.shell.trash(path),
          files,
          log: parts.log
        })
      )
    ],
    parts.log
  )
}
