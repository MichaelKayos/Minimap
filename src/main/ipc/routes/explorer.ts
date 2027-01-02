/** Anfragen des Bereichs Explorer. */
import { explorer } from '../../../shared/contract/explorer'
import { showEntryMenu, deleteEntries, type ExplorerWatch } from '../../explorer'
import type { SystemHost } from '../../host'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { FileWatcher } from '../../ports/file-watcher'
import type { Logger } from '../../ports/logger'
import type { PlatformId } from '../../ports/host-platform'
import type { MenuHost } from '../../ports/menu-host'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import { filesExistingFiles, filesLinkTarget } from '../../../shared/agent-api/operations/read-files'
import { operationRequest } from '../../../shared/contract/operation-request'
import { askGate, type AgentOperationParts } from './agent-operations'
import { environmentPathIn } from './window'

/** Was die Routen des Explorers brauchen. Kommt aus dem Zusammenbau (`app/compose.ts`). */
interface ExplorerParts extends AgentOperationParts {
  host: PlatformId
  files: EnvironmentFiles
  watcher: FileWatcher
  system: SystemHost
  menus: Pick<MenuHost, 'popup'>
  claudeReady(): boolean
  /** Die Ordner je Fenster, einmal im Zusammenbau gebaut (architecture/99). */
  explorers: ExplorerWatch
  log: Pick<Logger, 'error'>
}

export function routeExplorer(router: AppRouter, parts: ExplorerParts): Disposable {
  const { files, registry, system } = parts
  const environmentPathOf = environmentPathIn(registry)
  const target = askGate(parts, operationRequest(filesLinkTarget))
  const existing = askGate(parts, operationRequest(filesExistingFiles))
  return router.area(explorer, {
    showFolders: (folders, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) parts.explorers.showExplorerFolders(environment.path, folders, sender)
    },
    showMenu: (
      {
        path,
        canInsert,
        insertTitle,
        imported,
        canOpenBeside,
        inPane = false,
        reload,
        paneLocked,
        paneLayout,
        paneTab,
        newSession,
        newSessionFiles = 1
      },
      sender
    ) =>
      showEntryMenu(
        parts,
        environmentPathOf(sender),
        path,
        {
          imported,
          canInsert,
          insertTitle,
          canOpenBeside,
          inPane,
          reload,
          paneLocked,
          paneLayout,
          paneTab,
          newSession,
          newSessionFiles
        },
        sender
      ),
    linkTarget: async (path, sender) => {
      const answer = await target({ path }, sender)
      return 'reason' in answer ? null : answer.value
    },
    // Ohne Umgebung (das Fenster geht eben) gibt es keine Datei: nur `null`, kein Fehler.
    existingFiles: async (paths, sender) => {
      const answer = await existing({ paths }, sender)
      return 'reason' in answer ? paths.map(() => null) : answer.value
    },
    delete: ({ paths, permanent }, sender) =>
      deleteEntries(environmentPathOf(sender), paths, permanent, {
        trash: (path) => system.shell.trash(path),
        files,
        log: parts.log
      })
  })
}
