/** Anfragen des Bereichs Explorer. */
import { explorer } from '../../../shared/contract/explorer'
import { showEntryMenu, deleteEntries, existingFiles, type ExplorerWatch } from '../../explorer'
import type { SystemHost } from '../../host'
import type { WindowRegistry } from '../../ports/window-registry'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { FileWatcher } from '../../ports/file-watcher'
import type { Logger } from '../../ports/logger'
import type { PlatformId } from '../../ports/host-platform'
import type { MenuHost } from '../../ports/menu-host'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { ScopeOf } from '../../page/window-scope'
import { pathPlatformFor } from '../../../shared/path-containment'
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
  /** Die Ordner je Fenster, einmal im Zusammenbau gebaut (technik/177). */
  explorers: ExplorerWatch
  log: Pick<Logger, 'error'>
}

export function routeExplorer(router: AppRouter, parts: ExplorerParts): Disposable {
  const { files, registry, system } = parts
  const environmentPathOf = environmentPathIn(registry)
  return router.area(explorer, {
    showFolders: (folders, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment)
        parts.explorers.showExplorerFolders(
          files,
          environment.path,
          folders,
          sender,
          parts.scopeOf,
          parts.log,
          parts.watcher
        )
    },
    showMenu: (
      { path, canInsert, insertTitle, canOpenBeside, inPane = false, newSession, newSessionFiles = 1 },
      sender
    ) =>
      showEntryMenu(
        parts,
        environmentPathOf(sender),
        path,
        { canInsert, insertTitle, canOpenBeside, inPane, newSession, newSessionFiles },
        sender
      ),
    // Ohne Umgebung (das Fenster geht eben) gibt es keine Datei: nur `null`, kein Fehler.
    existingFiles: async (entries, sender) => {
      const environment = registry.environmentOf(sender)
      return environment
        ? existingFiles(files, environment.path, entries, pathPlatformFor(parts.host))
        : entries.map(() => null)
    },
    delete: ({ paths, permanent }, sender) =>
      deleteEntries(environmentPathOf(sender), paths, permanent, {
        trash: (path) => system.shell.trash(path),
        files,
        log: parts.log
      })
  })
}
