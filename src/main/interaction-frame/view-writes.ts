/**
 * Die lokale Auswahl gedrosselt in den Speicher (Q33): Jedes Schreiben legt die
 * ganze Datei der Umgebung neu ab, und ein Gast darf seine Auswahl beliebig oft
 * melden. Die erste Änderung schreibt sofort, weitere in der folgenden Pause
 * nur einmal an ihrem Ende, mit dem dann neuesten Stand. Vor Senden und beim
 * Schließen schreibt `flush` einen ausstehenden Stand sofort.
 */
import type { InteractionId } from '../../shared/interactions/ids'

/** So lange schreibt der Rahmen die Ansicht einer Frage höchstens einmal. */
export const VIEW_WRITE_MS = 500

export function createViewWrites(write: (id: InteractionId) => void) {
  const cooling = new Map<InteractionId, ReturnType<typeof setTimeout>>()
  const due = new Set<InteractionId>()

  function cool(id: InteractionId): void {
    cooling.set(
      id,
      setTimeout(() => {
        cooling.delete(id)
        if (!due.delete(id)) return
        write(id)
        cool(id)
      }, VIEW_WRITE_MS)
    )
  }

  function flush(id: InteractionId): void {
    if (due.delete(id)) write(id)
  }

  return {
    /** Die Auswahl einer Frage hat sich geändert. */
    changed(id: InteractionId): void {
      if (cooling.has(id)) {
        due.add(id)
        return
      }
      write(id)
      cool(id)
    },
    flush,
    /** Schreibt alles Ausstehende und hält die Pausen an. */
    dispose(): void {
      for (const id of [...due]) flush(id)
      for (const timer of cooling.values()) clearTimeout(timer)
      cooling.clear()
    }
  }
}
