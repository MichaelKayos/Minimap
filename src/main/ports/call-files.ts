/**
 * Die Dateien der Aufrufe und Prompttexte (cli-aufrufe/07, /08, /17): Ein Fachmodul liest eine ganz und ändert sie in
 * einem Zug. Welche Datei es ist und wie sie liegt, weiß nur der Adapter.
 */
import type { StoredRead, StoredWrite } from './stored-content'

export interface StoredFile {
  read(): StoredRead
  /**
   * Lesen, Ändern und Schreiben ohne Unterbrechung; bei einer neueren Fassung läuft `change` nicht.
   * `undefined` aus `change` schreibt nichts.
   */
  update(change: (current: unknown) => Record<string, unknown> | undefined): StoredWrite
}

export interface CallFiles {
  /** Programme und Abweichungen je Weg. */
  cliCalls: StoredFile
  /** Die geänderten Prompttexte. */
  prompts: StoredFile
  /** Der Pfad der Codex-Terminals aus der Zeit vor den Programmen der Aufrufe; zieht einmal um. */
  legacyCodex: { read(): unknown; clear(): void }
}
