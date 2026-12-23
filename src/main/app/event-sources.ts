/**
 * Die Quellen der Ereignisse, die je offener Umgebung laufen (erweiterungen/20), im Zusammenbau: der Wächter der
 * Umgebung für `files.changed`, der Vergleich der Stände des Boards für `ticket.*` und der Beginn der Abfrage des
 * Status für `session.*`. `opened` gehört zum Öffnen eines Fensters einer Umgebung (`onEnvironmentOpen`); was es
 * zurückgibt, endet mit dem Fenster. Hier statt in `compose.ts`, damit der Zusammenbau nur wenige Zeilen braucht.
 */
import type { AbsolutePath } from '../../shared/brands'
import { createEnvironmentWatch } from '../environment'
import { disposeAll } from '../lifecycle'
import type { BoardConfig } from '../ports/board-config'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { EventSink } from '../ports/event-sink'
import type { FileWatcher } from '../ports/file-watcher'
import type { Logger } from '../ports/logger'
import type { Sessions } from '../sessions'
import { createTicketEventSource, workflowConfigOf, type Board } from '../workflow'

interface EventSourceParts {
  watcher: FileWatcher
  files: EnvironmentFiles
  boardConfig: BoardConfig
  events: Pick<EventSink, 'publish'>
  board: Pick<Board, 'watch'>
  log: Pick<Logger, 'error'>
}

/** `sessions` entsteht im Zusammenbau erst nach den Fenstern; gefragt wird es erst beim Öffnen. */
export function environmentEventSources(parts: EventSourceParts, sessions: () => Pick<Sessions, 'watchStatus'>) {
  const { watcher, files, boardConfig, events, board, log } = parts
  const environments = createEnvironmentWatch({ watcher, events, log })
  const tickets = createTicketEventSource({
    events,
    configOf: (environment) => workflowConfigOf({ boardConfig, files }, environment),
    log
  })
  const snapshots = board.watch.onSnapshot(
    (environment, _page, snapshot) => void tickets.observe(environment, snapshot)
  )
  return {
    /** Ein Fenster zeigt jetzt die Umgebung `root`; `alongside` endet mit ihm (die Beiträge der Erweiterungen). */
    opened(root: AbsolutePath, alongside: Disposable): Disposable {
      const watch = environments.open(root)
      sessions().watchStatus()
      return disposeAll([alongside, watch, { dispose: () => tickets.forget(root) }], log)
    },
    dispose(): void {
      snapshots.dispose()
      environments.dispose()
    }
  }
}
