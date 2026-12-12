/**
 * Port „App-Daten“: Die Dateien der App im Nutzerdatenordner (nicht die von
 * Claude Code). Lesen, einen Schlüssel setzen, eine Datei ändern.
 * Umgesetzt in `adapters/app-data/`.
 */

/** Die Dateien der App. `settings.json` schreibt nur `createSettings` (`src/main/settings/`, app-rahmen/50). */
export const APP_FILES = {
  settings: 'settings.json',
  windowState: 'window-state.json',
  environments: 'environments.json',
  newSession: 'new-session.json',
  workflow: 'workflow.json',
  startedFrom: 'started-from.json',
  layouts: 'layouts.json',
  workspaceLibrary: 'workspace-library.json',
  worktrees: 'worktrees.json',
  worktreeSetup: 'worktree-setup.json',
  nativeSessions: 'native-sessions.json',
  inboxDrafts: 'inbox-drafts.json'
} as const

export type AppFile = (typeof APP_FILES)[keyof typeof APP_FILES]

/** Für Aufrufer, die nur bei einer belegbar leeren Datei einen neuen Stand annehmen dürfen. */
type AppDataRead = { kind: 'missing' | 'unavailable' } | { kind: 'read'; value: Record<string, unknown> }

/**
 * Jede Datei ist ein JSON-Objekt und trägt `version` (die Fassung der App, die sie
 * schrieb); der Adapter setzt sie beim Schreiben und nimmt sie beim Lesen weg. Eine Datei
 * ohne `version` gilt als Fassung 1. Gültiges JSON in anderer Form (Liste, Zahl, `null`)
 * gilt wie eine Datei, die kein JSON ist.
 */
type CheckedAppData = { ok: true; value: unknown } | { ok: false; reason: 'corrupt' | 'unsupported-version' }

export interface AppData {
  /**
   * Der Inhalt der Datei, ohne `version`; `undefined`, wenn es sie nicht gibt oder sie kein JSON enthält.
   * Ist sie nicht lesbar, wirft der Aufruf: Nicht lesbar heißt nicht leer.
   */
  read(file: AppFile): unknown
  /** Unterscheidet fehlende von unlesbaren, kaputten oder neueren Dateien. */
  inspect(file: AppFile): AppDataRead
  /** Wie read, unterscheidet aber eine fehlende Datei von kaputten oder neueren Daten. */
  readChecked(file: AppFile): CheckedAppData
  /**
   * Setzt einen Schlüssel der Datei (ein Objekt); die übrigen bleiben. `undefined` entfernt ihn.
   * Lesen, Ändern und Schreiben laufen ohne Unterbrechung: Zwei Schreiber derselben Datei
   * verlieren einander keine Schlüssel. Eine Datei, die kein JSON enthält, bleibt vorher als
   * `<name>.corrupt-<Zeitstempel>` erhalten und kommt ins Protokoll.
   */
  setKey(file: AppFile, key: string, value: unknown): void
  /**
   * Liest die Datei (`undefined`, wenn es sie nicht gibt oder sie kein JSON enthält), ruft `change`
   * mit dem Inhalt auf und ersetzt die Datei durch das Ergebnis, in einem Zug.
   * `undefined` als Ergebnis von `change` schreibt keinen neuen Inhalt. Eine Datei mit neuerer
   * `version` bleibt unverändert; `change` läuft dann nicht.
   */
  update(file: AppFile, change: (current: unknown) => unknown): void
}
