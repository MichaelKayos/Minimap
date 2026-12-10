/**
 * Das Board als ein Objekt: Gedächtnis des Lesens, Warteschlange der Nummern und die Wächter der Fenster. Der
 * Zusammenbau baut es einmal und reicht es den Routen; zwei Zusammenbauten teilen nichts (technik/170).
 */
import { boardWorktrees, type ViewWithChanges } from '../../shared/workflow/worktree-tickets'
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
  /**
   * Die Worktrees einer Umgebung aus der letzten Meldung, mit den Pfaden aus `git status` darin und den committeten
   * Tickets eines Features (worktree-management/12). Erst beim Lesen gefragt; ohne liest das Board nur den Hauptordner.
   */
  worktreesOf?: ((environmentPath: string) => readonly ViewWithChanges[]) | undefined
}

export function createBoard({ files, watcher, scopeOf, log, worktreesOf }: BoardParts) {
  const active = (environmentPath: string) => boardWorktrees(worktreesOf?.(environmentPath) ?? [])
  const state: BoardState = { readWorkflow: createWorkflowReader(), serially: createSerially(), worktreesOf: active }
  return {
    state,
    watch: createBoardWatch({ files, watcher, scopeOf, log, readWorkflow: state.readWorkflow, worktreesOf: active })
  }
}

export type Board = ReturnType<typeof createBoard>
