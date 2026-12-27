/**
 * Folgt den Dateien von Azure DevOps, solange ein Fenster die Seite zeigt (azure-devops/05): Verbindung und Backlog
 * ändern sich auch durch Git, einen Editor oder einen Agenten. Er hängt über den Port am einen Wächter der Umgebung
 * und endet mit der Seite oder dem Fenster. Während eines Abrufs schweigt er; dessen Ende meldet den Stand selbst.
 */
import { join } from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import type { BacklogState } from '../../shared/azure-devops/backlog'
import { AZURE_FOLDER, BACKLOG_FOLDER, CONNECTION_PATH } from '../../shared/azure-devops/connection'
import { follow, type Follower } from '../../shared/util/follow'
import type { Disposable } from '../ports/disposable'
import type { FileWatch, FileWatcher, WatchRule } from '../ports/file-watcher'
import type { Logger } from '../ports/logger'

/** So lange sammelt er Meldungen: Ein Pull ändert viele Dateien. */
const COLLECT_MS = 250
/** Der Name eines Eintrags direkt im Ordner von Azure DevOps. */
const nameIn = (path: string): string => path.slice(AZURE_FOLDER.length + 1)
const RULE: WatchRule = {
  depth: 1,
  keep: [CONNECTION_PATH, BACKLOG_FOLDER].map((path) => ({ depth: 0, name: nameIn(path) }))
}

interface BacklogWatchParts {
  watcher: FileWatcher
  log: Pick<Logger, 'error'>
  read(root: AbsolutePath): Promise<BacklogState>
  /** Ob im Ordner ein Abruf läuft. */
  busy(root: AbsolutePath): boolean
}

/** Der Wächter eines Fensters; nach `dispose` kann er neu beginnen. */
export interface BacklogWatch extends Disposable {
  /** Ab jetzt bekommt `publish` jeden neuen Stand der Dateien; den ersten liest die Seite selbst. */
  start(root: AbsolutePath, publish: (state: BacklogState) => void): void
}

export function createBacklogWatch({ watcher, log, read, busy }: BacklogWatchParts): BacklogWatch {
  let follower: Follower | undefined
  let watch: FileWatch | undefined
  const failed = (error: unknown): void => log.error('Backlog aus Azure DevOps lesen', error)

  function dispose(): void {
    follower?.close()
    watch?.close()
    follower = undefined
    watch = undefined
  }

  return {
    start(root, publish) {
      dispose()
      const current = follow<BacklogState>({
        read: () => read(root),
        // Zahlen und Zeit bleiben gleich, wenn sich nur ein Titel ändert.
        same: () => false,
        publish,
        collectMs: COLLECT_MS,
        pausePerRead: 2,
        failed
      })
      follower = current
      watch = watcher.watch(
        join(root, AZURE_FOLDER),
        RULE,
        (event) => {
          if (event.kind === 'error') failed(event.message)
          else if (event.kind !== 'ready' && !busy(root)) current.touch()
        },
        { environment: root, owner: 'azure-devops' }
      )
    },
    dispose
  }
}
