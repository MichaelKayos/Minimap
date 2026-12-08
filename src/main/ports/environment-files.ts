/**
 * Port „Dateien der Umgebung“: Textdateien im Projektordner schreiben, auf
 * genau eine Weise (technik/57), und Pfade aus der Oberfläche auflösen und
 * prüfen sowie Dateien lesen (technik/71). Umgesetzt in
 * `adapters/node-files/` (`text-files.ts`, `resolve.ts`, `read.ts`).
 *
 * Schreiben und Lesen nehmen Pfade, die schon aufgelöst und geprüft sind: Sie
 * prüfen nicht, ob sie in der Umgebung liegen. Das tun allein `resolve`,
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

/**
 * Was beim Lesen herauskommt. `bytes`: höchstens so viele, wie verlangt;
 * `size` ist die Größe beim Öffnen. Sonst: es fehlt (`missing`), ist ein Ordner
 * (`folder`), keine normale Datei (`notFile`, etwa eine Pipe oder ein Verweis
 * ohne `follow`), zu groß (`tooLarge`, nur bei `whole`) oder nicht lesbar.
 */
export type ReadResult =
  | { kind: 'bytes'; data: Uint8Array; size: number }
  | { kind: 'missing' | 'folder' | 'notFile' | 'tooLarge' | 'unreadable' }

export interface ReadOptions {
  /**
   * `whole` (Vorgabe): die ganze Datei, sonst `tooLarge`. `start`: höchstens
   * `maxBytes` vom Anfang, auch wenn die Datei größer ist.
   */
  mode?: 'whole' | 'start'
  /**
   * Einem Verweis am letzten Glied folgen. Ohne (Vorgabe) öffnet das Lesen
   * einen Verweis nicht: Das Ziel ist schon aufgelöst, und wird es jetzt zum
   * Verweis, könnte er nach außen führen. Nur für Dateien außerhalb der Umgebung.
   */
  follow?: boolean
}

/** Ein Eintrag eines Ordners. `link`: ein Verweis, ohne ihm zu folgen. */
export interface FolderEntry {
  name: string
  kind: 'file' | 'folder' | 'link' | 'other'
}

/**
 * Was es an einem Pfad gibt. `version` ist undurchsichtig: Ändert sich die
 * Datei, ändert sie sich auch (Gerät, Inode, Art, Größe, Zeiten).
 */
export interface FileStat {
  kind: 'file' | 'folder' | 'link' | 'other'
  size: number
  version: string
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
  /** Liest Bytes, siehe `ReadResult` und `ReadOptions`. */
  readBytes(target: string, maxBytes: number, options?: ReadOptions): Promise<ReadResult>
  /**
   * Der Text einer normalen Datei bis `maxBytes`, wenn er UTF-8 ohne Nullbyte
   * ist; eine BOM bleibt im Text. Sonst `undefined`.
   */
  readText(target: string, maxBytes: number, options?: Pick<ReadOptions, 'follow'>): Promise<string | undefined>
  /** Die Einträge eines Ordners, ohne Verweisen zu folgen. Wirft, wenn er sich nicht lesen lässt. */
  readDir(folder: string): Promise<FolderEntry[]>
  /**
   * Was es dort gibt; `undefined`, wenn nichts (ENOENT). Andere Fehler
   * gehen weiter. `follow: false` beschreibt einen Verweis selbst (`link`).
   */
  stat(target: string, options?: { follow?: boolean }): Promise<FileStat | undefined>
  /**
   * Schreibt `text` (UTF-8, so wie er ist: Zeilenenden und BOM bestimmt der
   * Aufrufer) erst in eine Temp-Datei im selben Ordner, prüft dann `expect` und
   * legt sie über das Ziel. Ein Absturz lässt keine halbe Datei zurück, ein
   * Verweis an der Stelle des Ziels wird durch die Datei ersetzt. Die Datei
   * behält ihre Rechte; Schreibvorgänge auf dasselbe Ziel laufen nacheinander.
   * `changed`: Der Stand passt nicht mehr (`{ sha256 }`), `exists`: Es gibt das
   * Ziel (`'absent'`). Dann bleibt alles, wie es ist. Fehler gehen weiter, die
   * Temp-Datei nicht.
   */
  writeText(target: string, text: string, expect: WriteExpectation): Promise<'saved' | 'changed' | 'exists'>
  /** Legt eine Datei an, nie über eine vorhandene (`wx`). Text als UTF-8. */
  createExclusive(target: string, data: string | Uint8Array): Promise<'created' | 'exists'>
  /**
   * Legt einen Ordner an, nur die letzte Stufe. Mit `parents` auch fehlende
   * Ordner darüber (`mkdir -p`); dann geht ein Fehler weiter, auch EEXIST für
   * eine Datei an der Stelle.
   */
  makeFolder(target: string, options?: { parents?: boolean }): Promise<'created' | 'exists'>
  /** Löscht eine Datei. */
  remove(target: string): Promise<'removed' | 'missing'>
  /**
   * Ob die App gerade selbst schreibt (`busy`), und eine Marke, die sich mit
   * jedem Beginn und Ende eines Schreibens ändert. Die Vorschau liest dann
   * nicht mit: Ein Stand mittendrin sähe wie eine Änderung von außen aus.
   */
  writing(): { busy: boolean; stamp: number }
}
