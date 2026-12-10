/**
 * Das Board mit den aktiven Worktrees (worktree-management/12): lesen aus dem
 * Hauptordner und jedem Worktree, und der Ordner, in den die App ein Ticket
 * schreibt. Welche Fassung gilt, entscheidet `shared/workflow/worktree-tickets.ts`.
 */
import { ticketLocation } from '../../shared/workflow/markdown'
import type { WorkflowSnapshot } from '../../shared/workflow/model'
import { mergeWorktreeSnapshots, ticketSource, type BoardWorktree } from '../../shared/workflow/worktree-tickets'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Logger } from '../ports/logger'
import type { ReadWorkflow } from './read'

/** Die aktiven Worktrees einer Umgebung, wie das Board sie braucht (`boardWorktrees`). */
export type BoardWorktreesOf = (environmentPath: string) => readonly BoardWorktree[]

/**
 * Der Stand des Boards: der Hauptordner und, je aktivem Worktree, derselbe
 * Basisordner darin, mit demselben Gedächtnis je Ordner (workflow-board/54).
 * Ein Worktree, der sich nicht lesen lässt, zählt nicht; das steht im Protokoll.
 */
export async function readBoard(
  readWorkflow: ReadWorkflow,
  files: EnvironmentFiles,
  environmentPath: string,
  root: string,
  worktrees: readonly BoardWorktree[],
  log: Pick<Logger, 'error'>
): Promise<WorkflowSnapshot> {
  const main = await readWorkflow(files, environmentPath, root)
  if (worktrees.length === 0) return main
  const copies = await Promise.all(
    worktrees.map(async (worktree) => {
      try {
        return { worktree, snapshot: await readWorkflow(files, worktree.path, root, { worktree: true }) }
      } catch (error) {
        log.error(`Workflow lesen im Worktree ${worktree.path}`, error)
        return undefined
      }
    })
  )
  return mergeWorktreeSnapshots(
    main,
    copies.filter((copy) => copy !== undefined)
  )
}

/** Gibt es die Datei `entry` unter `base`? */
async function holds(files: EnvironmentFiles, base: string, entry: string): Promise<boolean> {
  return (await files.kind(base, entry)) === 'file'
}

/**
 * Der Worktree, in den die App das Ticket `entry` (relativ zur Umgebung)
 * schreibt; `undefined`: der Hauptordner. Nach derselben Regel wie die Anzeige
 * (`ticketSource`), aus den Dateien, wie sie jetzt sind, nie aus einem Pfad der
 * Oberfläche. Zeigte die Karte eine andere Fassung, passt ihr `hash` nicht, und
 * das Schreiben endet mit `changed`.
 */
export async function ticketCopy(
  files: EnvironmentFiles,
  environmentPath: string,
  entry: string,
  worktrees: readonly BoardWorktree[]
): Promise<string | undefined> {
  const location = ticketLocation(entry)
  if (!location || worktrees.length === 0) return undefined
  const [inMain, ...held] = await Promise.all([
    holds(files, environmentPath, entry),
    ...worktrees.map((worktree) => holds(files, worktree.path, entry))
  ])
  return ticketSource(
    location,
    inMain ?? false,
    worktrees.filter((_, index) => held[index])
  )
}
