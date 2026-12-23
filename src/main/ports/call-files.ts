/**
 * Die Dateien der Aufrufe und Prompttexte (cli-aufrufe/07, /08, /17): Ein Fachmodul liest eine ganz und ändert sie in
 * einem Zug. Welche Datei es ist und wie sie liegt, weiß nur der Adapter.
 */
type StoredRead =
  | { ok: true; value: Record<string, unknown> | undefined }
  | { ok: false; reason: 'corrupt' | 'unsupported-version' | 'io' }

export interface StoredFile {
  read(): StoredRead
  /** Lesen, Ändern und Schreiben ohne Unterbrechung; bei einer neueren Fassung läuft `change` nicht, wirft bei Fehlern. */
  update(change: (current: unknown) => Record<string, unknown>): void
}

export interface CallFiles {
  /** Programme und Abweichungen je Weg. */
  cliCalls: StoredFile
  /** Die geänderten Prompttexte. */
  prompts: StoredFile
  /** Der Pfad der Codex-Terminals aus der Zeit vor den Programmen der Aufrufe; zieht einmal um. */
  legacyCodex: { read(): unknown; clear(): void }
}
