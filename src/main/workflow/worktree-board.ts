/**
 * Das Board mit den aktiven Worktrees (worktree-management/12): lesen aus dem
 * Hauptordner und jedem Worktree, und der Ordner, in den die App ein Ticket
 * schreibt. Welche Fassung gilt, entscheidet `shared/workflow/worktree-tickets.ts`.
 */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { gitFolder } from '../../shared/git/worktrees'
import { readTicket, ticketLocation } from '../../shared/workflow/markdown'
import type { WorkflowSnapshot } from '../../shared/workflow/model'
import { mergeWorktreeSnapshots, ticketSource, type BoardWorktree } from '../../shared/workflow/worktree-tickets'
import type { EnvironmentFiles } from '../ports/environment-files'
import { relativePath } from '../../shared/workflow/paths'
import type { Logger } from '../ports/logger'
import type { ReadWorkflow } from './read'
import type { BoardState } from './board'
import { readEntry } from './entries'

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
  environmentPath: AbsolutePath,
  root: string,
  worktrees: readonly BoardWorktree[],
  log: Pick<Logger, 'error'>
): Promise<WorkflowSnapshot> {
  const main = await readWorkflow(files, environmentPath, root)
  if (worktrees.length === 0) return main
  const copies = await Promise.all(
    worktrees.map(async (worktree) => {
      try {
        return { worktree, snapshot: await readWorkflow(files, gitFolder(worktree.path), root, { worktree: true }) }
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

/** Der Text des Tickets `entry` unter `base`, wie das Board ihn vergleicht; `undefined`: keine lesbare Datei. */
async function ticketText(files: EnvironmentFiles, base: AbsolutePath, entry: EntryPath): Promise<string | undefined> {
  const read = await readEntry(files, base, entry)
  return read && (readTicket(entry, read.text, read.version)?.markdown ?? read.text)
}

/**
 * Der Worktree, in den die App das Ticket `entry` (relativ zur Umgebung)
 * schreibt; `undefined`: der Hauptordner. Nach derselben Regel wie die Anzeige
 * (`ticketSource`), aus den Dateien, wie sie jetzt sind, und dem letzten
 * `git status` und den committeten Tickets je Worktree, nie aus einem Pfad der Oberfläche. Zeigte die Karte
 * eine andere Fassung, passt ihr `hash` nicht, und das Schreiben endet mit `changed`.
 */
export async function ticketCopy(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  entry: EntryPath,
  worktrees: readonly BoardWorktree[]
): Promise<AbsolutePath | undefined> {
  const location = ticketLocation(entry)
  if (!location || worktrees.length === 0) return undefined
  const [main, ...copies] = await Promise.all(
    [environmentPath, ...worktrees.map(({ path }) => gitFolder(path))].map((base) => ticketText(files, base, entry))
  )
  const holders = worktrees.flatMap((worktree, index) => {
    const copy = copies[index]
    return copy === undefined ? [] : [{ worktree, differs: copy !== main }]
  })
  const source = ticketSource({ path: entry, ...location }, main !== undefined, holders)
  return source === undefined ? undefined : gitFolder(source)
}

/**
 * Der Worktree, dessen Fassung des Tickets `entry` gilt, für Bilder im Text
 * und „Datei öffnen“: Sie meinen dieselbe Datei wie die Karte. Nach derselben
 * Regel wie das Schreiben (`ticketCopy`), mit den aktiven Worktrees des Boards;
 * `undefined`: der Hauptordner, auch für einen Pfad, der kein relativer ist.
 */
export async function copyOfTicket(
  state: Pick<BoardState, 'worktreesOf'>,
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  entry: string
): Promise<AbsolutePath | undefined> {
  const relative = relativePath(entry)
  if (relative === undefined || relative !== entry) return undefined
  return ticketCopy(files, environmentPath, relative, state.worktreesOf?.(environmentPath) ?? [])
}
