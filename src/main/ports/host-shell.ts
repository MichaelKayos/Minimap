/**
 * Port „Shell“: Adressen und Dateien an das System geben (architecture/47).
 * Umgesetzt in `adapters/electron/shell.ts`; E2E reicht Fakes hinein.
 */
export interface ShellHost {
  /** Öffnet die Adresse im Browser des Systems. */
  openUrl(url: string): Promise<void>
  /** Öffnet die Datei oder den Ordner im Standardprogramm. `null`: geöffnet, sonst der Grund. */
  openPath(path: string): Promise<string | null>
  /** Legt den Ordner an, falls er fehlt, und öffnet ihn. `null`: geöffnet, sonst der Grund. */
  openFolder(path: string): Promise<string | null>
  /** Zeigt den Eintrag in seinem Ordner (Finder, Explorer, Dateimanager). */
  reveal(path: string): void
  /** In den Papierkorb. Scheitert, wenn es keinen gibt oder der Eintrag sich nicht verschieben lässt. */
  trash(path: string): Promise<void>
}
