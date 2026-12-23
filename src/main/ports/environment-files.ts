/**
 * Port „Dateien der Umgebung“: Textdateien im Projektordner lesen und
 * schreiben, auf genau eine Weise (architecture/25, architecture/52), und Pfade aus der
 * Oberfläche auflösen und prüfen (architecture/37). Umgesetzt in
 * `adapters/node-files/` (`text-files.ts`, `entries.ts`, `resolve.ts`, `read.ts`, `write.ts`).
 *
 * Aufrufer nennen eine Umgebung (ein Ordner, beim Öffnen schon aufgelöst) und
 * einen Eintrag darin, relativ und mit `/`. Beides sind Marken (`AbsolutePath`,
 * `EntryPath` in `shared/brands.ts`, architecture/101): Ein voller Pfad als Eintrag
 * ist ein Fehler des Übersetzers. Auflösen, Prüfen und Benutzen sind
 * ein Aufruf: Der Adapter löst den Eintrag auf, prüft, dass er in der Umgebung
 * liegt, und benutzt dann genau dieses Ziel. Vorbild ist `Vault` über
 * `DataAdapter` bei Obsidian (Review 5.2, O1 bis O3).
 *
 * Zwei Absichten beim Lesen: Lesen zum Anzeigen darf später aus einem
 * Zwischenspeicher kommen, Lesen zum Schreiben nie. `readText` ist heute beides
 * und liest immer von der Platte. Wer eine vorhandene Textdatei ändert oder
 * anlegt, nimmt `update` (architecture/90): lesen, prüfen, rechnen und schreiben in
 * einem Aufruf, mit dem Stand, den die Oberfläche gelesen hat (`expect`).
 * `writeText` ist der Baustein darunter; außerhalb der Adapter ruft ihn niemand.
 *
 * Fehler kommen als geschlossene Menge von Gründen (`FileReason`), nie als
 * Ausnahme, Text oder Code des Systems.
 *
 * Zwei Funktionen lösen auf, beide gegen die Umgebung, wie der Aufrufer sie
 * nennt (beim Öffnen schon aufgelöst, `open-environment.ts`); eine Umgebung
 * hinter einem Verweis liegt also nicht in sich selbst:
 * - `resolve`: ein Eintrag, den es geben soll, mit seinem Pfad. Benutzt von
 *   allen Methoden mit Umgebung und Eintrag und von Aufrufern, die einen
 *   absoluten Pfad weitergeben: Papierkorb (`path`), Öffnen, Wächter und
 *   Arbeitsordner einer Session (`target`). Wer nur wissen will, ob es einen
 *   Eintrag gibt, fragt `kind` (architecture/90).
 * - `checkReference`: ein Pfad, der noch nicht ganz existieren muss (Verweise
 *   in Tickets, `makeFolder` mit `parents`). Es zählt der tiefste vorhandene
 *   Teil; kein Pfad, nur der bereinigte relative Pfad.
 *
 * Mit absoluten Pfaden arbeiten nur `readTextAt` und `folderAt`, für Dateien
 * und Ordner außerhalb der Umgebung (Benutzervorlagen, Arbeitsordner einer Session).
 *
 * Nicht hier: die Dateien der App (`ports/app-data.ts`).
 */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { FileReason, Refused } from '../../shared/file-problem'
import type { Sha1OfBytes, Sha256OfText } from '../../shared/text-shape'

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
 * - `denied`: Der App fehlen die Rechte, an der Datei oder an ihrem Ordner.
 * - `no-space`: Auf dem Laufwerk ist kein Platz mehr.
 * - `read-only`: Das Laufwerk ist nur lesbar, oder die Datei selbst ist schreibgeschützt (`update`).
 * - `failed`: sonst; die Ursache steht nicht im Ergebnis.
 * Die drei Gründe zu Rechten und Laufwerk kommen nur beim Ändern vor (architecture/54).
 * Die Liste steht in `shared/file-problem.ts`: Über den Vertrag geht ein Grund
 * als Daten (`FileProblem`), die Oberfläche übersetzt ihn (reliability/09).
 */
export type { FileReason, Refused }

/**
 * Ein gelesener Stand. `version` ist für Aufrufer undurchsichtig: Sie geben sie
 * nur an `writeText` zurück oder vergleichen sie mit einer anderen `version`
 * derselben Datei. Gleicher Inhalt, gleiche `version`.
 */
export interface TextVersion {
  text: string
  version: string
}

/** Warum eine Textdatei nicht lesbar ist, ganz oder als Ausschnitt. */
type TextReason = 'missing' | 'not-a-file' | 'outside' | 'too-large' | 'not-text' | 'failed'

export type ReadTextResult = TextVersion | Refused<TextReason>

/**
 * Ein Ausschnitt der Zeilen einer Textdatei (`readLines`): `lines` ohne Zeilenende, `more`, ob danach noch Zeilen
 * kommen, `total` die Zahl aller Zeilen, nur wenn sie ohne weiteres Lesen bekannt ist.
 */
export interface LineRange {
  lines: string[]
  more: boolean
  total?: number | undefined
}

export type ReadLinesResult = LineRange | Refused<TextReason>

/**
 * Unter welcher Bedingung `writeText` ersetzt:
 * - `{ version }`: Die Datei hat noch diesen Stand. Fehlt sie, ist das eine Änderung.
 * - `'absent'`: Es gibt dort nichts.
 * - `'any'`: ohne Bedingung.
 */
export type WriteExpectation = { version: string } | 'absent' | 'any'

/** Nach dem Schreiben: die `version` des neuen Stands, oder warum nicht. */
export type WriteTextResult =
  | { version: string }
  | Refused<
      | 'missing'
      | 'not-a-file'
      | 'outside'
      | 'locked'
      | 'changed'
      | 'exists'
      | 'denied'
      | 'no-space'
      | 'read-only'
      | 'failed'
    >

/**
 * Unter welcher Bedingung `update` ändert:
 * - `expect: { version }`: Die Datei hat noch diesen Stand (den die Oberfläche
 *   gelesen hat). Sonst `changed`, auch wenn sie fehlt, ohne `change` aufzurufen.
 * - `expect: 'absent'`: Es gibt dort nichts; sonst `exists`. Legt an.
 * - ohne `expect`: jeder Stand. Ändert ein anderes Programm die Datei zwischen
 *   Lesen und Ersetzen, beginnt es mit dem neuen Stand von vorn, einige Male;
 *   danach `changed`.
 * - `create`: Fehlt die Datei, bekommt `change` `undefined` und sie entsteht
 *   neu, auch mit `expect: { version }` (eine gelöschte Datei wiederherstellen);
 *   ihr Ordner muss da sein. Ohne `create` und ohne `'absent'`: `missing`.
 */
export interface UpdateOptions extends TextOptions {
  expect?: { version: string } | 'absent' | undefined
  create?: boolean | undefined
}

/**
 * Was aus dem Text wird: der neue Text, oder `undefined` für keine Änderung.
 * `text` und `version` sind der gelesene Stand; `undefined` für eine fehlende
 * Datei (nur mit `create` oder `expect: 'absent'`). Darf warten (etwa auf das
 * Lesen anderer Dateien) und läuft je Versuch einmal.
 */
export type UpdateChange<T extends string | undefined = string | undefined> = (
  text: T,
  version: T
) => string | undefined | Promise<string | undefined>

/**
 * Nach `update`: der Text danach und seine `version`; `written`, wenn er sich
 * geändert hat. Gibt `change` für eine fehlende Datei nichts zurück, bleibt sie
 * fehlend: `missing`.
 */
export type UpdateResult = (TextVersion & { written: boolean }) | Refused

/** Was ein Eintrag ist. `link`: ein Verweis, ohne ihm zu folgen. */
export type EntryKind = 'file' | 'folder' | 'link' | 'other'

/**
 * Ein Eintrag eines Ordners. `link` nur bei einem Verweis und nur mit
 * `list(…, { links: true })`. `stamp` nur bei einer Datei und nur mit
 * `list(…, { stamps: true })`: ändert sich mit Inhalt, Größe, Rechten oder
 * einem Ersetzen, undurchsichtig, nur zum Vergleichen. Fehlt er bei einer
 * Datei, ist ihr Stand nicht gesichert (sie wurde eben erst geändert, siehe
 * `STAMP_SETTLE_MS` im Adapter); wer ihn braucht, liest sie dann neu.
 */
export interface FolderEntry {
  name: string
  kind: EntryKind
  link?: PathLinkTarget | undefined
  stamp?: string | undefined
}

export interface TextOptions {
  /** Größer gilt als `too-large`. Vorgabe: 1 000 000 Bytes. */
  maxBytes?: number
}

/**
 * Ein Pfad aus der Oberfläche, relativ zur Umgebung, nach dem Auflösen der
 * Verweise in seinen Ordnern. Das letzte Glied bleibt, wie es ist: Ist es ein
 * Verweis, ist `path` der Verweis.
 * - `entry`: Es gibt ihn, `target` ist sein aufgelöstes Ziel in der Umgebung;
 *   `entry` ist der angenommene Pfad, so wie er kam, als Marke (architecture/103).
 * - `link`: Es gibt ihn, sein Ziel liegt aber draußen (`outside`) oder fehlt
 *   bzw. lässt sich nicht auflösen (`missing`).
 * - `absent`: Sein Ordner liegt in der Umgebung, ihn selbst gibt es nicht.
 * - `outside`: kein Text, außerhalb (auch über einen Verweis in einem Ordner
 *   des Pfads) oder die Umgebung selbst.
 * - `unreachable`: Sein Ordner fehlt (`missing`) oder lässt sich nicht lesen (`failed`).
 */
export type Resolved =
  | { kind: 'entry'; path: AbsolutePath; target: AbsolutePath; entry: EntryPath }
  | { kind: 'link'; path: AbsolutePath; to: 'outside' | 'missing' }
  | { kind: 'absent'; path: AbsolutePath }
  | { kind: 'outside' }
  | { kind: 'unreachable'; reason: 'missing' | 'failed' }

/** Wohin ein Verweis zeigt: auf eine Datei oder einen Ordner drinnen oder draußen, oder ins Leere. */
export type PathLinkTarget = { kind: 'file' | 'folder'; where: 'inside' | 'outside' } | 'broken'

/** Bytes vom Anfang einer Datei. `size`: ihre Größe beim Öffnen; `version` nur, wenn `data` die ganze Datei ist. */
export interface FileBytes {
  data: Uint8Array
  size: number
  version?: string | undefined
}

/** Warum `readBytes` keine Bytes liefert. */
export type BytesRefusal = Refused<'missing' | 'not-a-file' | 'outside' | 'too-large' | 'failed'>

/**
 * Was über einen vorhandenen Eintrag bekannt ist, nach seinem Verweis:
 * - `kind`: `file`, `folder` oder `other` (eine Pipe, ein Gerät).
 * - `identity`: gleich, solange an dieser Stelle dasselbe liegt (nicht ersetzt).
 * - `stamp`: ändert sich mit Inhalt, Größe, Rechten oder einem Ersetzen.
 * - `executable`: Ein Ausführungsrecht ist gesetzt.
 * - `writable`: Die App darf die Datei selbst ändern (nicht nur ihren Ordner).
 * `identity` und `stamp` sind undurchsichtig, nur zum Vergleichen.
 */
export interface EntryStat {
  /** Letzte Inhaltsänderung laut Dateisystem, Millisekunden seit 1970. */
  modifiedAt?: number
  kind: Exclude<EntryKind, 'link'>
  identity: string
  stamp: string
  executable: boolean
  writable: boolean
}

export interface EnvironmentFiles {
  /** Dateinamen direkter Unterordner, ohne Verweisen zu folgen oder Inhalte zu lesen. */
  childNames?(environment: AbsolutePath, folder: EntryPath, children: readonly string[]): Promise<Set<string> | Refused>

  /**
   * Die Kennzeichen, die der Hauptprozess außerhalb der Adapter braucht: SHA-1
   * der Bytes für Vorschau und Editor, SHA-256 des Textes für `setup.json`.
   * Der Adapter rechnet sie an einer Stelle; die Typen stehen in `shared/text-shape`.
   */
  hash: { sha1OfBytes: Sha1OfBytes; sha256OfText: Sha256OfText }
  /**
   * Der Text der Datei `entry`, wenn sie eine normale Datei aus UTF-8 ohne
   * Nullbyte bis `maxBytes` ist; eine BOM bleibt im Text. Einem Verweis folgt
   * das Lesen, solange sein Ziel in der Umgebung liegt.
   */
  readText(environment: AbsolutePath, entry: EntryPath, options?: TextOptions): Promise<ReadTextResult>
  /**
   * Die Zeilen `from` (ab 1) bis `from + count - 1` der Textdatei `entry`, ohne sie ganz zu laden: Das Lesen hört
   * nach der ersten Zeile hinter dem Ausschnitt auf (ollama-integration/05, G14). Zeilen enden an `\n` oder `\r\n`; ein
   * Zeilenende am Schluss ist keine weitere Zeile. Eine Zeile kommt auf ein Zeichen über `OWN_TOOL_LIMITS.lineLength`
   * gekürzt. `maxBytes` (Vorgabe 256 MiB): größer gilt als `too-large`. `not-text` für ein Nullbyte oder kein UTF-8 im
   * gelesenen Teil. Verweisen folgt es wie `readText`.
   */
  readLines(
    environment: AbsolutePath,
    entry: EntryPath,
    range: { from: number; count: number },
    options?: TextOptions
  ): Promise<ReadLinesResult>
  /**
   * Die Bytes der Datei `entry`. `whole` (Vorgabe): ganz, höchstens `limit`
   * Bytes, sonst `too-large`. `start`: höchstens `limit` Bytes vom Anfang, auch
   * wenn die Datei größer ist. Verweisen folgt es wie `readText`; aus einer
   * Pipe oder einem Gerät liest es nicht (`not-a-file`, wie bei einem Ordner).
   */
  readBytes(
    environment: AbsolutePath,
    entry: EntryPath,
    limit: number,
    options?: { mode?: 'whole' | 'start' }
  ): Promise<FileBytes | BytesRefusal>
  /**
   * Der Baustein unter `update`; außerhalb der Adapter ruft ihn niemand.
   * Schreibt `text` (UTF-8, so wie er ist: Zeilenenden und BOM bestimmt der
   * Aufrufer) erst in eine Temp-Datei im selben Ordner, prüft dann `expect` und
   * legt sie über das Ziel. Ein Absturz lässt keine halbe Datei zurück. Ist
   * `entry` ein Verweis in der Umgebung, wird sein Ziel ersetzt. Die Datei
   * behält ihre Rechte; Schreibvorgänge auf dasselbe Ziel laufen nacheinander.
   * Scheitert es, bleibt alles, wie es ist.
   */
  writeText(
    environment: AbsolutePath,
    entry: EntryPath,
    text: string,
    expect: WriteExpectation
  ): Promise<WriteTextResult>
  /**
   * Der eine Weg, eine Textdatei der Umgebung zu ändern oder anzulegen
   * (architecture/90): lesen, Bedingung prüfen (`UpdateOptions`), `change` rechnen
   * lassen, gegen den gelesenen Stand schreiben (wie `writeText` mit
   * `{ version }` bzw. `'absent'`). Aufrufe auf denselben Eintrag laufen
   * nacheinander. Liest sich die Datei nicht als Text, kommt der Grund des
   * Lesens zurück, ohne `change` aufzurufen.
   */
  update(
    environment: AbsolutePath,
    entry: EntryPath,
    change: UpdateChange<string>,
    options?: UpdateOptions & { create?: false | undefined; expect?: { version: string } | undefined }
  ): Promise<UpdateResult>
  update(
    environment: AbsolutePath,
    entry: EntryPath,
    change: UpdateChange,
    options: UpdateOptions
  ): Promise<UpdateResult>
  /** Legt eine Datei an, nie über etwas Vorhandenes (`exists`). Text als UTF-8. Die `version` des neuen Stands.
   * Mit `atomic` ist die Veröffentlichung ohne atomare Verknüpfung ausgeschlossen. */
  createExclusive(
    environment: AbsolutePath,
    entry: EntryPath,
    data: string | Uint8Array,
    canPublish?: () => Promise<boolean>,
    mode?: 'atomic'
  ): Promise<{ version: string } | Refused>
  /**
   * Legt einen Ordner an, nur die letzte Stufe; `exists`, wenn dort schon
   * etwas liegt. Mit `parents` auch fehlende Ordner darüber (`mkdir -p`),
   * solange der vorhandene Teil des Pfads in der Umgebung liegt.
   */
  makeFolder(
    environment: AbsolutePath,
    entry: EntryPath,
    options?: { parents?: boolean }
  ): Promise<'created' | 'exists' | Refused>
  /**
   * Löscht eine Datei endgültig; bei einem Verweis (auch einer Junction unter
   * Windows) den Verweis, nie sein Ziel. Mit `recursive` auch einen Ordner mit
   * allem darin, ohne Verweisen darin zu folgen. `locked`: Ein anderes Programm
   * hält ihn. Den Papierkorb kennt der Port nicht (`ShellHost.trash`).
   * Mit `expect: { version }` (wie bei `writeText`) nur, wenn die Datei noch
   * diesen Stand hat, sonst `changed`; das gilt für eine normale Datei, nicht
   * für Ordner und Verweise, und läuft unter der Sperre des Ziels.
   */
  remove(
    environment: AbsolutePath,
    entry: EntryPath,
    options?: { recursive?: boolean; expect?: { version: string } }
  ): Promise<'removed' | Refused>
  /**
   * Löscht einen leeren Ordner, nie etwas darin und nie rekursiv (mcp-server/13):
   * `exists`, wenn noch etwas darin liegt; `not-a-file`, wenn dort kein Ordner
   * liegt, auch ein Verweis. Für Aufrufer, die einen eben angelegten Ordner
   * wieder wegräumen.
   */
  removeEmptyFolder(environment: AbsolutePath, entry: EntryPath): Promise<'removed' | Refused>
  /**
   * Ließe sich `entry` bewegen (in den Papierkorb)? Benennt ihn kurz um und
   * zurück. `locked` oder `failed`, wenn nicht; ging das Zurückbenennen schief,
   * liegt er unter `leftAs` (Name im selben Ordner).
   */
  probeMove(
    environment: AbsolutePath,
    entry: EntryPath
  ): Promise<'movable' | (Refused & { leftAs?: string | undefined })>
  /**
   * Die Einträge eines Ordners, ohne ihren Verweisen zu folgen; `''` ist die
   * Umgebung selbst. Mit `links` steht bei jedem Verweis, wohin er zeigt. Mit
   * `stamps` bekommt jede Datei ihren Stempel (`FolderEntry.stamp`), mit
   * einem Auflösen des Ordners statt eines Aufrufs je Datei (architecture/22).
   */
  list(
    environment: AbsolutePath,
    folder: EntryPath,
    options?: { links?: boolean; stamps?: boolean }
  ): Promise<FolderEntry[] | Refused>
  /**
   * Was `entry` ist; `''` ist die Umgebung selbst. Ohne `follow: false` folgt
   * es einem Verweis, solange sein Ziel in der Umgebung liegt; mit beschreibt
   * es den Verweis selbst (`link`).
   */
  kind(environment: AbsolutePath, entry: EntryPath, options?: { follow?: boolean }): Promise<EntryKind | Refused>
  /** Was über `entry` bekannt ist, siehe `EntryStat`; `''` ist die Umgebung selbst. Verweisen folgt es wie `kind`. */
  stat(environment: AbsolutePath, entry: EntryPath): Promise<EntryStat | Refused>
  /**
   * Ein relativer Pfad (ohne `..`, siehe `relativePath`), dessen tiefster
   * vorhandener Teil nach dem Auflösen in der Umgebung liegt; der Rest darf
   * fehlen. Ein Verweis ohne Ziel am Ende zählt nicht. Der bereinigte Pfad,
   * sonst `undefined`. Geprüft gegen die Umgebung, wie sie dasteht, wie bei `resolve`.
   */
  checkReference(environment: AbsolutePath, path: string): Promise<EntryPath | undefined>
  /**
   * Ob die App gerade selbst in `environment` schreibt (`busy`), und eine
   * Marke, die sich mit jedem Beginn und Ende eines Schreibens dort ändert. Die
   * Vorschau liest dann nicht mit: Ein Stand mittendrin sähe wie eine Änderung
   * von außen aus.
   */
  writing(environment: AbsolutePath): { busy: boolean; stamp: number }

  /**
   * Löst `entry` (relativ zur Umgebung) auf, siehe `Resolved`. Die
   * Sicherheitsprüfung ist `containsPath` nach den Regeln des Systems, gegen
   * die Umgebung, wie sie dasteht. Die eine Auflösung für vorhandene Einträge;
   * zum Unterschied zu `checkReference` siehe oben.
   */
  resolve(environment: AbsolutePath, entry: unknown): Promise<Resolved>
  /** Wie `readText` an einem Pfad außerhalb der Umgebung (Benutzervorlagen); `undefined` statt eines Grunds. Mit `follow` folgt es einem Verweis am Ende. */
  readTextAt(target: AbsolutePath, maxBytes: number, options?: { follow?: boolean }): Promise<string | undefined>
  /** Ob an einem Pfad außerhalb der Umgebung ein Ordner liegt, auch über einen Verweis (Arbeitsordner einer Session). */
  folderAt(path: AbsolutePath): Promise<boolean>
}
