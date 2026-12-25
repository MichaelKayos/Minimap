/**
 * Port „Dialoge“: Meldungen, Ordner- und Dateiwahl und der Fehler beim Start, wie der
 * Hauptprozess sie vom System braucht (architecture/47). Nur JSON und `WindowConnection`.
 * Umgesetzt in `adapters/electron/dialog.ts`; E2E reicht Fakes hinein.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { WindowConnection } from './connection'

interface DialogMessage {
  kind: 'info' | 'warning' | 'error' | 'question'
  message: string
  detail?: string
  buttons?: string[]
  defaultId?: number
  cancelId?: number
}

/** Warum eine gewählte Datei nicht geschrieben wurde: `denied` ohne Rechte am Ort, `io` sonst. */
export type SaveFileReason = 'denied' | 'io'

/** Welche Dateien die Dateiwahl zeigt: ein Name für die Auswahl und die Endungen. */
interface FileFilter {
  name: string
  extensions: string[]
}

export interface DialogHost {
  /** Über dem Fenster der Seite, ohne Seite für sich. Das Ergebnis ist der gewählte Knopf. */
  message(page: WindowConnection | null, message: DialogMessage): Promise<number>
  chooseImport?(page: WindowConnection, folders: boolean): Promise<string[]>
  /** Ein Ordner, auch ein neu angelegter; `hidden` zeigt auch versteckte. `null`: abgebrochen. */
  chooseFolder(page: WindowConnection | null, options?: { hidden: boolean }): Promise<string | null>
  chooseExecutable?(page: WindowConnection): Promise<string | null>
  /**
   * Der Speichern-Dialog: ein Ort für eine neue Datei, `suggestedName` vorgeschlagen,
   * `extension` (ohne Punkt) als Filter, etwa für den Kosten-CSV oder die Zieldatei eines Exports
   * (agent-driven-interactions/24). `null`: abgebrochen.
   */
  chooseSaveFile(
    page: WindowConnection | null,
    options: { suggestedName: string; extension: string }
  ): Promise<string | null>
  /**
   * Schreibt `text` (UTF-8) an den Ort, den `chooseSaveFile` eben lieferte, auch außerhalb der
   * Umgebung; eine Datei dort wird ersetzt, wie der Dialog des Systems es bestätigt hat.
   */
  writeChosenFile(path: string, text: string): Promise<{ ok: true } | { ok: false; reason: SaveFileReason }>
  /**
   * Eine vorhandene Datei mit einer der Endungen (`extensions` ohne Punkt),
   * etwa eine `DESIGN.md` zum Importieren (design-systems/06). `null`: abgebrochen.
   */
  chooseFile(page: WindowConnection | null, filter: FileFilter): Promise<AbsolutePath | null>
  /** Der letzte Weg, etwa wenn die App nicht startet. */
  fatal(title: string, detail: string): void
}
