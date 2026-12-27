/**
 * Die eine Form einer Zustandsquelle im Hauptprozess (architecture/138): Wer einen ganzen Stand meldet, den andere
 * Teile des Hauptprozesses brauchen (das Board, die Worktrees, die Liste der Sessions, die nativen Sessions), meldet
 * ihn hierüber, nicht über eine eigene Menge von Zuhörern. Eine Tatsache „etwas ist passiert“ geht dagegen über den
 * Katalog (`localEvents`). Welche Mengen von Zuhörern es daneben noch gibt, steht mit Grund in
 * `tests/lint/zustandsquellen.test.ts`.
 */
import type { Disposable } from '../ports/disposable'

export interface StateSource<Value extends unknown[]> {
  /** Hört auf jeden Stand; das Ergebnis meldet ab. */
  on(listener: (...value: Value) => void): Disposable
  /** Gibt den Stand allen, die gerade zuhören, in der Folge ihrer Anmeldung. */
  emit(...value: Value): void
}

export function createStateSource<Value extends unknown[]>(): StateSource<Value> {
  const listeners = new Set<(...value: Value) => void>()
  return {
    on(listener) {
      listeners.add(listener)
      return { dispose: () => void listeners.delete(listener) }
    },
    emit(...value) {
      for (const listener of listeners) listener(...value)
    }
  }
}
