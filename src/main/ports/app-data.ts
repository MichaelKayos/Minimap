/**
 * Port „App-Daten“: Die Dateien der App im Nutzerdatenordner (nicht die von
 * Claude Code). Lesen, einen Schlüssel setzen, eine Datei ersetzen.
 * Umgesetzt in `adapters/app-data/`.
 */

/** Die Dateien der App. `settings.json` ist die einzige mit mehreren Schreibern. */
export const APP_FILES = {
  settings: 'settings.json',
  windowState: 'window-state.json',
  environments: 'environments.json',
  newSession: 'new-session.json',
  workflow: 'workflow.json',
  startedFrom: 'started-from.json'
} as const

export type AppFile = (typeof APP_FILES)[keyof typeof APP_FILES]

export interface AppData {
  /**
   * Der Inhalt der Datei; `undefined`, wenn es sie nicht gibt oder sie kein JSON enthält.
   * Ist sie nicht lesbar, wirft der Aufruf: Nicht lesbar heißt nicht leer.
   */
  read(file: AppFile): unknown
  /**
   * Setzt einen Schlüssel der Datei (ein Objekt); die übrigen bleiben. `undefined` entfernt ihn.
   * Lesen, Ändern und Schreiben laufen ohne Unterbrechung: Zwei Schreiber derselben Datei
   * verlieren einander keine Schlüssel.
   */
  setKey(file: AppFile, key: string, value: unknown): void
  /** Ersetzt den ganzen Inhalt der Datei. */
  replace(file: AppFile, value: unknown): void
}
