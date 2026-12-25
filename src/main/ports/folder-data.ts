/**
 * Port: Minimaps eigene Daten zu Ordnern, die ganz verschwinden (ADR 0048), in jeder Datei des Nutzerdatenordners. Ein
 * Port für alle Speicher statt einer Methode je Speicher: So steht an einer Stelle, was zu einem Ordner gehört, und eine
 * neue Datei ohne Regel fällt auf (`adapters/app-data/folder-rules.ts`).
 */
import type { AbsolutePath } from '../../shared/brands'

export interface FolderData {
  /**
   * Wie viele Texte des Nutzers zu diesen Ordnern nur hier stehen, etwa ungespeicherte aus dem Editor; `plan` entfernte
   * sie mit. `unreadable`: Ein Speicher, in dem welche stehen könnten, ließ sich nicht lesen. Das ist nie „keine“.
   */
  unsaved(folders: readonly AbsolutePath[]): Promise<number | { reason: 'unreadable' }>
  /**
   * Berechnet, was zu diesen Ordnern und allem darin gehört, solange es sie gibt: Manche Schlüssel sind ein Hash des
   * Pfads, und die Namen der Worktrees stehen nur auf der Platte. Das Ergebnis entfernt die Daten; ein Speicher, der
   * scheitert, steht im Protokoll und unter `failed`, die anderen gehen trotzdem. Beides wirft nie.
   *
   * Mit `to` sind die Ordner umgezogen, Stelle für Stelle: Was `unsaved` zählt und alles von Erweiterungen steht danach
   * unter dem neuen Pfad, nur der Rest geht. Was sich nicht mitnehmen lässt, bleibt unter dem alten; ein
   * Eintrag am neuen Ort wird nie ersetzt.
   */
  plan(
    folders: readonly AbsolutePath[]
  ): Promise<(to?: readonly AbsolutePath[]) => Promise<{ failed: readonly string[] }>>
}
