/**
 * Arbeitsstände und Arbeitskopien in beiden Leserichtungen (M15, Ticket 75; ADR 0032). Beide
 * Richtungen lesen denselben Index des Bestands: Der Editor eines Stands zeigt seine Arbeitskopien,
 * die Ansicht eines Worktrees ihre Stände. Eine Zuordnung, deren Pfad heute ein anderer Ordner
 * belegt (`replaced`), zählt nur noch beim Stand als veralteter Verweis, nie bei der neuen Kopie.
 *
 * Drei getrennte Orte (D51): die Vorschau (die Arbeitskopie, die der Hauptbereich zeigt), die
 * aktuelle Arbeitskopie des Fensters (nur durch „Als Arbeitskopie wählen“ gewechselt) und das
 * Schreibziel einer Session (ihr Arbeitsordner, fest ab dem Start). Hier stehen nur Vergleiche und
 * Namen; den Zustand hält `stores/checkout-selection.ts`.
 */
import { worktreeName, type WorktreeView } from '../../../shared/git/worktrees'
import { containsPath, sameFolder, type PathPlatform } from '../../../shared/path-containment'
import type { Assignment } from '../../../shared/work-contexts/assignments'

/** Die Stände, die der Arbeitskopie unter `path` zugeordnet sind; ersetzte Verweise nicht. */
export function assignedAt(rows: readonly Assignment[], path: string, platform: PathPlatform): Assignment[] {
  return rows.filter((row) => row.status !== 'replaced' && sameFolder(row.path, path, platform))
}

/** Die Arbeitskopien eines Stands, auch fehlende und ersetzte: als veraltete Verweise. */
export function assignedTo(rows: readonly Assignment[], contextId: string): Assignment[] {
  return rows.filter((row) => row.contextId === contextId)
}

/** Was es braucht, um eine Arbeitskopie zu benennen. */
interface CheckoutNaming {
  /** Der Hauptordner, der Ordner der Umgebung. */
  environment: string
  /** Sein Branch, wenn bekannt. */
  mainBranch: string | null | undefined
  worktrees: readonly Pick<WorktreeView, 'path' | 'branch'>[]
  /** Das Wort für den Hauptordner ohne bekannten Branch. */
  mainWord: string
  platform: PathPlatform
}

/** Der Name einer Arbeitskopie wie im Clickdummy: ihr Branch, sonst ihr Ordnername. */
export function checkoutName(path: string, naming: CheckoutNaming): string {
  if (sameFolder(path, naming.environment, naming.platform)) return naming.mainBranch || naming.mainWord
  const tree = naming.worktrees.find((one) => sameFolder(one.path, path, naming.platform))
  return tree?.branch ?? worktreeName(path)
}

/** Der Ordner einer Ansicht: `null` meint den Hauptordner. */
export const checkoutPath = (path: string | null, environment: string): string => path ?? environment

/**
 * Die Arbeitskopie, in der `path` liegt: der Worktree oder Hauptordner mit dem längsten passenden
 * Pfad, sonst `path` selbst. So nennt ein Unterordner als Arbeitsordner seine Arbeitskopie.
 */
export function checkoutOf(path: string, roots: readonly string[], platform: PathPlatform): string {
  const containing = roots.filter((root) => containsPath(root, path, platform))
  return containing.sort((a, b) => b.length - a.length)[0] ?? path
}

/**
 * Was am Eingabefeld steht: das Schreibziel der Session und, nur wenn sie abweicht, die aktuelle
 * Arbeitskopie. Weder Start noch Versand ändern eine von beiden.
 */
export function sessionFolder(
  cwd: string,
  current: string | undefined,
  roots: readonly string[],
  platform: PathPlatform
): { target: string; current?: string } {
  const target = checkoutOf(cwd, roots, platform)
  return current === undefined || sameFolder(target, current, platform) ? { target } : { target, current }
}

/**
 * Die gewählte Arbeitskopie, solange es sie gibt; fehlt ihr Ordner oder steht sie nicht mehr in der
 * Liste, gilt der Hauptordner. Die Wahl selbst bleibt, bis der Nutzer neu wählt.
 */
export function currentCheckout(
  chosen: string | undefined,
  environment: string,
  worktrees: readonly Pick<WorktreeView, 'path' | 'state'>[],
  platform: PathPlatform
): string {
  if (chosen === undefined) return environment
  const tree = worktrees.find((one) => sameFolder(one.path, chosen, platform))
  return tree && tree.state?.kind !== 'missing' ? tree.path : environment
}

/** Der Pfad, wie Git den Worktree nennt (für seine Ansicht); `null` der Hauptordner, `undefined` unbekannt. */
export function viewPathOf(
  path: string,
  environment: string,
  worktrees: readonly Pick<WorktreeView, 'path'>[],
  platform: PathPlatform
): string | null | undefined {
  if (sameFolder(path, environment, platform)) return null
  return worktrees.find((one) => sameFolder(one.path, path, platform))?.path
}
