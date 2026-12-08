/**
 * Port „Dateien der Umgebung“: Textdateien im Projektordner schreiben, auf
 * genau eine Weise (technik/57), und Pfade aus der Oberfläche auflösen und
 * prüfen (technik/71). Umgesetzt in
 * `adapters/node-files/` (`text-files.ts`, `resolve.ts`).
 *
 * Schreiben nimmt Pfade, die schon aufgelöst und geprüft sind: Es
 * prüft nicht, ob sie in der Umgebung liegen. Das tun allein `resolve`,
 * `resolveEntry`, `resolveNew` und `checkReference`.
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

/**
 * Ein Pfad aus der Oberfläche, relativ zur Umgebung, nach dem Auflösen der
 * Verweise in seinen Ordnern. Das letzte Glied bleibt, wie es ist: Ist es ein
 * Verweis, ist `path` der Verweis.
 * - `entry`: Es gibt ihn, `target` ist sein aufgelöstes Ziel in der Umgebung.
 * - `link`: Es gibt ihn, sein Ziel liegt aber draußen (`outside`) oder fehlt
 *   bzw. lässt sich nicht auflösen (`missing`).
 * - `absent`: Sein Ordner liegt in der Umgebung, ihn selbst gibt es nicht.
 * - `outside`: kein Text, außerhalb (auch über einen Verweis in einem Ordner
 *   des Pfads) oder die Umgebung selbst.
 * - `unreachable`: Sein Ordner fehlt oder lässt sich nicht lesen (`code`).
 */
export type Resolved =
  | { kind: 'entry'; path: string; target: string }
  | { kind: 'link'; path: string; to: 'outside' | 'missing' }
  | { kind: 'absent'; path: string }
  | { kind: 'outside' }
  | { kind: 'unreachable'; code?: string | undefined }

/** Ein vorhandener Eintrag: er selbst (bei einem Verweis der Verweis) und, wenn es in der Umgebung liegt, sein Ziel. */
export interface EntryPaths {
  path: string
  target?: string | undefined
}

export interface EnvironmentFiles {
  /**
   * Löst `entry` (relativ zur Umgebung) auf, siehe `Resolved`. Die
   * Sicherheitsprüfung ist `containsPath` nach den Regeln des Systems, gegen
   * die Umgebung, wie sie dasteht (sie ist beim Öffnen schon aufgelöst).
   */
  resolve(environmentPath: string, entry: unknown): Promise<Resolved>
  /**
   * Ein vorhandener Eintrag in der Umgebung; `undefined` sonst. Ein Verweis
   * zählt, sein Ziel steht nur in `target`, wenn es in der Umgebung liegt.
   */
  resolveEntry(environmentPath: string, entry: unknown): Promise<EntryPaths | undefined>
  /**
   * Wo eine neue Datei entstünde: ihr Pfad, wenn ihr Ordner in der Umgebung
   * liegt und es sie noch nicht gibt. Sonst `exists`, `outside` oder `missing`
   * (Ordner fehlt oder ist nicht lesbar). Angelegt wird ohne Verweisen zu
   * folgen (`createExclusive`, `wx`).
   */
  resolveNew(environmentPath: string, entry: string): Promise<{ path: string } | 'exists' | 'outside' | 'missing'>
  /**
   * Ein relativer Pfad (ohne `..`, siehe `relativePath`), dessen tiefster
   * vorhandener Teil nach dem Auflösen in der Umgebung liegt; der Rest darf
   * fehlen. Ein Verweis ohne Ziel am Ende zählt nicht. Der bereinigte Pfad,
   * sonst `undefined`.
   */
  checkReference(environmentPath: string, path: string): Promise<string | undefined>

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
