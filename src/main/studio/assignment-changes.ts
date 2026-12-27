/**
 * Meldet, dass sich die Zuordnung Prototyp → Session einer Umgebung geändert
 * hat (N14). Die Routen des Studios und der Designsysteme teilen sie: Der
 * Worktree der Session eines Designsystems (D22) gilt erst, wenn die
 * Designsysteme neu lesen. Lebt so lange wie die Routen, kein Modulzustand.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { Disposable } from '../ports/disposable'

export interface AssignmentChanges {
  /** Die Zuordnung in `environment` hat sich geändert. */
  changed(environment: AbsolutePath): void
  /** Hört auf Änderungen, bis `dispose`. */
  listen(listener: (environment: AbsolutePath) => void): Disposable
}

export function createAssignmentChanges(): AssignmentChanges {
  const listeners = new Set<(environment: AbsolutePath) => void>()
  return {
    changed(environment) {
      for (const listener of listeners) listener(environment)
    },
    listen(listener) {
      const own = (environment: AbsolutePath) => listener(environment)
      listeners.add(own)
      return { dispose: () => void listeners.delete(own) }
    }
  }
}
