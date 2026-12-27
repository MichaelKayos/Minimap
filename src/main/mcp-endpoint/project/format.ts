/**
 * Die Naht für Formate von Projektdateien der Agenten (mcp-server/08; 10 fügt `.codex/config.toml`, 11
 * `.gemini/settings.json` an, ohne den Kern zu ändern). Ein Format kennt nur Text: Es liest die eigenen Einträge,
 * setzt sie und nimmt sie heraus, und lässt jedes andere Byte der Datei stehen, soweit das Format es erlaubt. Lesen,
 * Hash, Diff, Bedingung und atomares Schreiben macht der Kern (`setup.ts`) über den Port der Umgebungsdateien.
 *
 * Jede Methode gibt `undefined` für einen Text zurück, der kein gültiges Dokument des Formats ist (Grund
 * `file-invalid`). `text` ist `undefined`, wenn die Datei fehlt.
 */
import type { EntryPath } from '../../../shared/brands'
import type { ProjectAgentFile, ProjectEntries } from '../../../shared/mcp/project-setup'

/** Was ein Format über den Rechner wissen darf: der Port aus den Einstellungen (für Formate ohne Variablen in `url`). */
export interface ProjectFormatContext {
  port: number
}

export interface ProjectFileFormat {
  /** Die Datei, wie die Oberfläche sie nennt. */
  readonly file: ProjectAgentFile
  /** Dieselbe Datei als Eintrag der Umgebung (`childEntry(ROOT_ENTRY, …)`). */
  readonly entry: EntryPath
  /** Der Ordner der Datei, wenn sie nicht oben in der Umgebung liegt; der Kern legt ihn vor dem Anlegen an. */
  readonly folder?: EntryPath | undefined
  /** Der Zustand jedes eigenen Eintrags. Ohne Datei sind alle `missing`. */
  entries(text: string | undefined, context: ProjectFormatContext): ProjectEntries | undefined
  /**
   * Der Text mit allen eigenen Einträgen genau wie erzeugt; vorhandene mit demselben Namen ersetzt, fehlende
   * angefügt. Ohne Datei der Text einer neuen Datei mit nur den eigenen Einträgen.
   */
  setUp(text: string | undefined, context: ProjectFormatContext): string | undefined
  /** Der Text ohne die eigenen Einträge; was sie umgab (etwa ein leeres `mcpServers`), bleibt stehen. */
  remove(text: string): string | undefined
}
