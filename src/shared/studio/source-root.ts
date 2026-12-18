/**
 * Wogegen eine Dateiquelle aufgelöst wird (S12): gegen den Arbeitsordner der
 * zugeordneten Session, damit die Vorschau zeigt, was ihr Agent ändert. Der
 * Pfad der Quelle ist relativ zum Projekt; arbeitet die Session in einem
 * Worktree, gilt dessen Wurzel, sonst der Ordner des Fensters, auch wenn die
 * Session in einem Unterordner gestartet ist. Ohne Session, mit aufgeräumtem
 * Worktree oder ohne Git gilt der Ordner des Fensters. Die Ablage selbst bleibt
 * nach S8 immer im Ordner des Fensters.
 */
import type { Session } from '../session'

export interface SourceRoot {
  /** Der Ordner, gegen den der relative Pfad der Quelle gilt. */
  root: string
  /** `session`: der Worktree der Session; `window`: der Ordner des Fensters. */
  where: 'session' | 'window'
}

export function fileSourceRoot(
  windowFolder: string,
  session: Pick<Session, 'worktree' | 'worktreeRemoved'> | undefined
): SourceRoot {
  const worktree = session?.worktree
  if (worktree && !session.worktreeRemoved) return { root: worktree, where: 'session' }
  return { root: windowFolder, where: 'window' }
}
