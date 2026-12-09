/**
 * Port „Dateien der Umgebung“: Textdateien im Projektordner lesen und
 * schreiben, auf genau eine Weise (technik/57, technik/109), und Pfade aus der
 * Oberfläche auflösen und prüfen (technik/71). Umgesetzt in
 * `adapters/node-files/` (`text-files.ts`, `entries.ts`, `resolve.ts`, `read.ts`, `write.ts`).
 *
 * Aufrufer nennen eine Umgebung (ein Ordner, beim Öffnen schon aufgelöst) und
 * einen Eintrag darin, relativ und mit `/`. Auflösen, Prüfen und Benutzen sind
 * ein Aufruf: Der Adapter löst den Eintrag auf, prüft, dass er in der Umgebung
 * liegt, und benutzt dann genau dieses Ziel. Vorbild ist `Vault` über
 * `DataAdapter` bei Obsidian (Review 5.2, O1 bis O3).
 *
 * Zwei Absichten beim Lesen: Lesen zum Anzeigen darf später aus einem
 * Zwischenspeicher kommen, Lesen zum Schreiben nie. `readText` ist heute beides
 * und liest immer von der Platte; wer schreiben will, schreibt gegen die
 * `version` des gelesenen Stands oder nimmt `update`.
 *
 * Fehler kommen als geschlossene Menge von Gründen (`FileReason`), nie als
 * Ausnahme, Text oder Code des Systems.
 *
 * Mit absoluten Pfaden arbeiten nur noch `resolve`, `resolveEntry`, `readBytes`,
 * `readTextAt` und `writeTextAt`: für den Explorer bis technik/111 und für
 * Dateien außerhalb der Umgebung.
 *
 * Nicht hier: die Dateien der App (`ports/app-data.ts`).
 */

/**
 * Warum ein Aufruf nicht ging:
 * - `missing`: Es gibt den Eintrag (oder seinen Ordner) nicht, oder ein Verweis zeigt ins Leere.
 * - `not-a-file`: Dort liegt etwas anderes (ein Ordner statt einer Datei, eine Datei statt eines Ordners, eine Pipe).
 * - `outside`: kein Text, außerhalb der Umgebung (auch über einen Verweis) oder die Umgebung selbst.
 * - `too-large`: größer als erlaubt.
 * - `not-text`: kein UTF-8 oder mit Nullbyte.
 * - `locked`: Ein anderes Programm hält die Datei (unter Windows).
 * - `changed`: Die Datei hat nicht mehr den erwarteten Stand.
 * - `exists`: Es gibt dort schon etwas.
 * - `failed`: sonst; die Ursache steht nicht im Ergebnis.
 */
export type FileReason = 'missing' | 'not-a-file' | 'outside' | 'too-large' | 'not-text' | 'locked' | 'changed' | 'exists' | 'failed'

/** Ein gescheiterter Aufruf mit einem der Gründe `R`. */
export interface Refused<R extends FileReason = FileReason> {
  reason: R
}

/**
 * Ein gelesener Stand. `version` ist für Aufrufer undurchsichtig: Sie geben sie
 * nur an `writeText` zurück oder vergleichen sie mit einer anderen `version`
 * derselben Datei. Gleicher Inhalt, gleiche `version`.
 */
export interface TextVersion {
  text: string
  version: string
}

export type ReadTextResult = TextVersion | Refused<'missing' | 'not-a-file' | 'outside' | 'too-large' | 'not-text' | 'failed'>

/**
 * Unter welcher Bedingung `writeText` ersetzt:
 * - `{ version }`: Die Datei hat noch diesen Stand. Fehlt sie, ist das eine Änderung.
 * - `'absent'`: Es gibt dort nichts.
 * - `'any'`: ohne Bedingung.
 */
export type WriteExpectation = { version: string } | 'absent' | 'any'

/** Nach dem Schreiben: die `version` des neuen Stands, oder warum nicht. */
export type WriteTextResult = { version: string } | Refused<'missing' | 'not-a-file' | 'outside' | 'locked' | 'changed' | 'exists' | 'failed'>

/** Nach `update`: der Text danach und seine `version`; `written`, wenn er sich geändert hat. */
export type UpdateResult = (TextVersion & { written: boolean }) | Refused

/** Was ein Eintrag ist. `link`: ein Verweis, ohne ihm zu folgen. */
export type EntryKind = 'file' | 'folder' | 'link' | 'other'

/** Ein Eintrag eines Ordners. */
export interface FolderEntry {
  name: string
  kind: EntryKind
}

export interface TextOptions {
  /** Größer gilt als `too-large`. Vorgabe: 1 000 000 Bytes. */
  maxBytes?: number
}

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
 * - `unreachable`: Sein Ordner fehlt (`missing`) oder lässt sich nicht lesen (`failed`).
 */
export type Resolved =
  | { kind: 'entry'; path: string; target: string }
  | { kind: 'link'; path: string; to: 'outside' | 'missing' }
  | { kind: 'absent'; path: string }
  | { kind: 'outside' }
  | { kind: 'unreachable'; reason: 'missing' | 'failed' }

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

/** Unter welcher Bedingung `writeTextAt` ersetzt: wie `WriteExpectation`, mit dem SHA-256 der Bytes. */
export type TargetExpectation = { sha256: string } | 'absent' | 'any'

export interface EnvironmentFiles {
  /**
   * Der Text der Datei `entry`, wenn sie eine normale Datei aus UTF-8 ohne
   * Nullbyte bis `maxBytes` ist; eine BOM bleibt im Text. Einem Verweis folgt
   * das Lesen, solange sein Ziel in der Umgebung liegt.
   */
  readText(environment: string, entry: string, options?: TextOptions): Promise<ReadTextResult>
  /** Die Bytes der Datei `entry`, ganz, höchstens `maxBytes` (sonst `too-large`). Verweisen folgt es wie `readText`. */
  readData(environment: string, entry: string, maxBytes: number): Promise<{ data: Uint8Array } | Refused<'missing' | 'not-a-file' | 'outside' | 'too-large' | 'failed'>>
  /**
   * Schreibt `text` (UTF-8, so wie er ist: Zeilenenden und BOM bestimmt der
   * Aufrufer) erst in eine Temp-Datei im selben Ordner, prüft dann `expect` und
   * legt sie über das Ziel. Ein Absturz lässt keine halbe Datei zurück. Ist
   * `entry` ein Verweis in der Umgebung, wird sein Ziel ersetzt. Die Datei
   * behält ihre Rechte; Schreibvorgänge auf dasselbe Ziel laufen nacheinander.
   * Scheitert es, bleibt alles, wie es ist.
   */
  writeText(environment: string, entry: string, text: string, expect: WriteExpectation): Promise<WriteTextResult>
  /**
   * Lesen, ändern, schreiben unter der Sperre des Ziels: `change` bekommt den
   * Text und gibt den neuen zurück (`undefined`: nichts zu tun). Ändert ein
   * anderes Programm die Datei dazwischen, beginnt es mit dem neuen Stand von
   * vorn, einige Male; danach `changed`. Fehlt die Datei, `missing`, ohne
   * `change` aufzurufen.
   */
  update(environment: string, entry: string, change: (text: string) => string | undefined, options?: TextOptions): Promise<UpdateResult>
  /** Legt eine Datei an, nie über etwas Vorhandenes (`exists`). Text als UTF-8. Die `version` des neuen Stands. */
  createExclusive(environment: string, entry: string, data: string | Uint8Array): Promise<{ version: string } | Refused>
  /**
   * Legt einen Ordner an, nur die letzte Stufe; `exists`, wenn dort schon
   * etwas liegt. Mit `parents` auch fehlende Ordner darüber (`mkdir -p`),
   * solange der vorhandene Teil des Pfads in der Umgebung liegt.
   */
  makeFolder(environment: string, entry: string, options?: { parents?: boolean }): Promise<'created' | 'exists' | Refused>
  /** Löscht eine Datei; bei einem Verweis den Verweis, nie sein Ziel. */
  remove(environment: string, entry: string): Promise<'removed' | Refused>
  /** Die Einträge eines Ordners, ohne ihren Verweisen zu folgen. */
  list(environment: string, folder: string): Promise<FolderEntry[] | Refused>
  /**
   * Was `entry` ist. Ohne `follow: false` folgt es einem Verweis, solange sein
   * Ziel in der Umgebung liegt; mit beschreibt es den Verweis selbst (`link`).
   */
  kind(environment: string, entry: string, options?: { follow?: boolean }): Promise<EntryKind | Refused>
  /**
   * Ein relativer Pfad (ohne `..`, siehe `relativePath`), dessen tiefster
   * vorhandener Teil nach dem Auflösen in der Umgebung liegt; der Rest darf
   * fehlen. Ein Verweis ohne Ziel am Ende zählt nicht. Der bereinigte Pfad,
   * sonst `undefined`.
   */
  checkReference(environment: string, path: string): Promise<string | undefined>
  /**
   * Ob die App gerade selbst in `environment` schreibt (`busy`), und eine
   * Marke, die sich mit jedem Beginn und Ende eines Schreibens dort ändert. Die
   * Vorschau liest dann nicht mit: Ein Stand mittendrin sähe wie eine Änderung
   * von außen aus.
   */
  writing(environment: string): { busy: boolean; stamp: number }

  /**
   * Löst `entry` (relativ zur Umgebung) auf, siehe `Resolved`. Die
   * Sicherheitsprüfung ist `containsPath` nach den Regeln des Systems, gegen
   * die Umgebung, wie sie dasteht.
   */
  resolve(environment: string, entry: unknown): Promise<Resolved>
  /**
   * Ein vorhandener Eintrag in der Umgebung; `undefined` sonst. Ein Verweis
   * zählt, sein Ziel steht nur in `target`, wenn es in der Umgebung liegt.
   */
  resolveEntry(environment: string, entry: unknown): Promise<EntryPaths | undefined>
  /** Liest Bytes an einem aufgelösten Pfad, siehe `ReadResult` und `ReadOptions`. */
  readBytes(target: string, maxBytes: number, options?: ReadOptions): Promise<ReadResult>
  /** Wie `readText`, an einem aufgelösten Pfad oder außerhalb der Umgebung; `undefined` statt eines Grunds. */
  readTextAt(target: string, maxBytes: number, options?: Pick<ReadOptions, 'follow'>): Promise<string | undefined>
  /**
   * Wie `writeText`, an einem aufgelösten Pfad. `changed`: Der Stand passt
   * nicht mehr (`{ sha256 }`), `exists`: Es gibt das Ziel (`'absent'`). Fehler
   * gehen weiter, die Temp-Datei nicht.
   */
  writeTextAt(target: string, text: string, expect: TargetExpectation): Promise<'saved' | 'changed' | 'exists'>
}
