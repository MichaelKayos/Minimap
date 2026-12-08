/**
 * Port „Dateien der Umgebung“, erster Teil: Textdateien im Projektordner
 * schreiben, auf genau eine Weise (technik/57). Umgesetzt in
 * `adapters/node-files/text-files.ts`. Pfade sind schon aufgelöst und geprüft:
 * Der Port prüft nicht, ob sie in der Umgebung liegen.
 *
 * Nicht hier: das Speichern des Editors an Ort und Stelle (`explorer/save.ts`)
 * und die Dateien der App (`ports/app-data.ts`).
 */

/**
 * Unter welcher Bedingung `writeText` ersetzt:
 * - `{ sha256 }`: Die Datei hat noch diesen Stand (SHA-256 ihrer Bytes, gleich
 *   `sha256OfText` des gelesenen Textes). Fehlt sie, ist das eine Änderung.
 * - `'absent'`: Es gibt dort nichts.
 * - `'any'`: ohne Bedingung.
 */
export type WriteExpectation = { sha256: string } | 'absent' | 'any'

export interface EnvironmentFiles {
  /**
   * Schreibt `text` (UTF-8, so wie er ist: Zeilenenden und BOM bestimmt der
   * Aufrufer) erst in eine Temp-Datei im selben Ordner, prüft dann `expect` und
   * legt sie über das Ziel. Ein Absturz lässt keine halbe Datei zurück, ein
   * Verweis an der Stelle des Ziels wird durch die Datei ersetzt.
   * `changed`: Der Stand passt nicht mehr (`{ sha256 }`), `exists`: Es gibt das
   * Ziel (`'absent'`). Dann bleibt alles, wie es ist. Fehler gehen weiter, die
   * Temp-Datei nicht.
   */
  writeText(target: string, text: string, expect: WriteExpectation): Promise<'saved' | 'changed' | 'exists'>
  /** Legt eine Datei an, nie über eine vorhandene (`wx`). Text als UTF-8. */
  createExclusive(target: string, data: string | Uint8Array): Promise<'created' | 'exists'>
  /** Legt einen Ordner an (nur die letzte Stufe). */
  makeFolder(target: string): Promise<'created' | 'exists'>
  /** Löscht eine Datei. */
  remove(target: string): Promise<'removed' | 'missing'>
  /**
   * Ob die App gerade selbst schreibt (`busy`), und eine Marke, die sich mit
   * jedem Beginn und Ende eines Schreibens ändert. Die Vorschau liest dann
   * nicht mit: Ein Stand mittendrin sähe wie eine Änderung von außen aus.
   */
  writing(): { busy: boolean; stamp: number }
}
