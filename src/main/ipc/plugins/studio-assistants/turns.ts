/**
 * Die laufenden Züge der Assistenten über alle Fenster (erweiterungen/31, Kriterium 4): ein Zug eines Interviews oder
 * eine Teilaufgabe der Ideen trägt sich mit seinem Abbruch ein und beim Ende aus. Beenden und Abschalten fragen
 * vorher (`running`); endet die Erweiterung, brechen alle ab (`dispose`). Schließt ein Fenster, enden seine Züge
 * schon über die Routen und tragen sich dabei aus.
 */
import type { Disposable } from '../../../ports/disposable'

export interface Turns extends Disposable {
  /** Trägt den Zug ein; die Rückgabe trägt ihn wieder aus. */
  track(stop: AbortController): () => void
  /** Wie viele Züge laufen. */
  count(): number
}

export function createTurns(): Turns {
  const running = new Map<symbol, AbortController>()
  return {
    track(stop) {
      const key = Symbol('turn')
      running.set(key, stop)
      return () => void running.delete(key)
    },
    count: () => running.size,
    dispose() {
      const stops = [...running.values()]
      running.clear()
      for (const stop of stops) stop.abort()
    }
  }
}
