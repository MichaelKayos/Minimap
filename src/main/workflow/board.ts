/**
 * Das Board als ein Objekt: Gedächtnis des Lesens, Warteschlange der Nummern (`serially`) und die Wächter der
 * Fenster. Der Zusammenbau baut es einmal und reicht es den Routen; zwei Zusammenbauten teilen nichts (architecture/94).
 */
import type { AbsolutePath } from '../../shared/brands'
import { join } from 'node:path'
import type { Language } from '../../shared/i18n'
import type { WorkflowConfig, WorkflowSnapshot } from '../../shared/workflow/model'
import { boardWorktrees, type BoardWorktree, type ViewWithChanges } from '../../shared/workflow/worktree-tickets'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FileWatcher } from '../ports/file-watcher'
import type { Logger } from '../ports/logger'
import type { ScopeOf } from '../page/connection-scope'
import { createWorkflowReader, type ReadWorkflow } from './read'
import { createReviewHistory } from './review-history'
import { reviewClock } from './review-times'
import type { AppData } from '../ports/app-data'
import { createBoardWatch } from './watch'
import type { createAssignments } from './assignment'
import { readBoard } from './worktree-board'

/** Führt `run` erst aus, wenn alles vorher für `key` Begonnene fertig ist (`createSerially`). */
type Serially = <T>(key: string, run: () => Promise<T>) => Promise<T>

/**
 * Was das Board zwischen zwei Aufrufen hält: das Gedächtnis des Lesens und die Warteschlange der Nummern. Der
 * Zusammenbau baut es einmal (`createBoard`, architecture/94); die Schreiber bekommen es als `state` in `BoardWrite`.
 */
export interface BoardState {
  reviewHistory?: ReturnType<typeof createReviewHistory> | undefined
  assignments?: ReturnType<typeof createAssignments> | undefined
  readWorkflow: ReadWorkflow
  serially: Serially
  /**
   * Die aktiven Worktrees einer Umgebung (worktree-management/12): Ein Ticket, dessen Fassung aus einem
   * Worktree gilt, schreibt die App dorthin. Ohne gilt nur der Hauptordner.
   */
  worktreesOf?: ((environmentPath: string) => readonly BoardWorktree[]) | undefined
}

/**
 * Was ein Schreiber im Board über seine Umgebung weiß: den Zustand des Boards, den Datei-Port, den Ordner der
 * Umgebung, ihre Konfiguration und die Sprache. Jeder Schreiber (`write-*.ts`) bekommt es als erstes Argument;
 * die Route baut es je Aufruf (`boardWriteOf` in `ipc/routes/workflow.ts`, architecture/98).
 */
export interface BoardWrite {
  state: BoardState
  files: EnvironmentFiles
  environmentPath: AbsolutePath
  config: WorkflowConfig
  language: Language
}

/**
 * Die Warteschlange: Sie führt `run` erst aus, wenn alles vorher für `key` Begonnene fertig ist. Nur
 * für die Vergabe von Nummern: Alle Fenster legen über diesen Prozess an, und
 * zwei gleichzeitig angelegte Tickets bekommen verschiedene Nummern.
 */
export function createSerially(): Serially {
  const queues = new Map<string, Promise<unknown>>()
  return function serially<T>(key: string, run: () => Promise<T>): Promise<T> {
    const result = (queues.get(key) ?? Promise.resolve()).then(run, run)
    const tail = result.then(
      () => undefined,
      () => undefined
    )
    queues.set(key, tail)
    void tail.then(() => {
      if (queues.get(key) === tail) queues.delete(key)
    })
    return result
  }
}

/** Der Schlüssel für `serially`: ein Eintrag einer Umgebung. */
export const queueKey = (environmentPath: AbsolutePath, entry: string): string =>
  join(environmentPath, ...entry.split('/'))

interface BoardParts {
  appData?: AppData
  assignments?: BoardState['assignments']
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

export function createBoard({ appData, assignments, files, watcher, scopeOf, log, worktreesOf }: BoardParts) {
  const active = (environmentPath: string) => boardWorktrees(worktreesOf?.(environmentPath) ?? [])
  const state: BoardState = {
    reviewHistory: appData ? createReviewHistory(appData) : undefined,
    assignments,
    readWorkflow: createWorkflowReader(),
    serially: createSerially(),
    worktreesOf: active
  }
  return {
    state,
    watch: createBoardWatch({
      reviewSince: appData ? reviewClock(files, appData) : undefined,
      files,
      watcher,
      scopeOf,
      log,
      readWorkflow: state.readWorkflow,
      worktreesOf: active
    }),
    /**
     * Der Stand des Boards einer Umgebung ohne Fenster dazu, wie die Fenster ihn bekommen: mit den
     * geltenden Fassungen aus den aktiven Worktrees und demselben Gedächtnis (always-on-agents/04).
     */
    read: (environmentPath: AbsolutePath, root: string): Promise<WorkflowSnapshot> =>
      readBoard(state.readWorkflow, files, environmentPath, root, active(environmentPath), log)
  }
}

export type Board = ReturnType<typeof createBoard>
