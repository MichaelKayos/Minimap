/**
 * Das Board als ein Objekt: Gedächtnis des Lesens, Warteschlange der Nummern und die Wächter der Fenster. Der
 * Zusammenbau baut es einmal und reicht es den Routen; zwei Zusammenbauten teilen nichts (technik/170).
 */
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FileWatcher } from '../ports/file-watcher'
import type { Logger } from '../ports/logger'
import type { ScopeOf } from '../page/window-scope'
import { createWorkflowReader } from './read'
import { createBoardWatch } from './watch'
import { createSerially, type BoardState } from './write-queue'

interface BoardParts {
  files: EnvironmentFiles
  /** Der Wächter der App (Port `FileWatcher`). */
  watcher: FileWatcher
  scopeOf: ScopeOf
  log: Pick<Logger, 'error'>
}

export function createBoard({ files, watcher, scopeOf, log }: BoardParts) {
  const state: BoardState = { readWorkflow: createWorkflowReader(), serially: createSerially() }
  return { state, watch: createBoardWatch({ files, watcher, scopeOf, log, readWorkflow: state.readWorkflow }) }
}

export type Board = ReturnType<typeof createBoard>
