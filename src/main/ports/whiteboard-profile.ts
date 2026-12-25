/**
 * Was die Whiteboard-Bibliothek im Profil hält (whiteboards/06): den Index der persönlichen Boards und die Ansichten
 * mit Anheftungen und Reihenfolge. Zwei Dokumente, die der Adapter ungeprüft reicht; ihre Form kennt die Bibliothek
 * (`library/index-file.ts`, `library/views.ts`).
 */
import type { Refused } from '../../shared/file-problem'

export interface WhiteboardDocument {
  /** Der Name des Dokuments für einen Fehler, den die Oberfläche nennt. */
  readonly name: string
  /** Der gespeicherte Inhalt; `undefined`, wenn es keinen gibt oder er sich nicht lesen lässt. */
  read(): unknown
  /**
   * Ändert den Inhalt in einem Zug mit dem Schreiben; `undefined` aus `apply` schreibt nichts. Ein kaputtes oder von
   * einer neueren App geschriebenes Dokument bleibt stehen (`read-only`), `apply` läuft dann nicht.
   */
  change(
    apply: (current: Record<string, unknown>) => Record<string, unknown> | undefined
  ): { ok: true } | Refused<'read-only' | 'failed'>
}

export interface WhiteboardProfile {
  index: WhiteboardDocument
  views: WhiteboardDocument
}
