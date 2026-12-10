/**
 * Wo der Git-Ordner zu einem Ordner liegt, wird in `src/shared/git/git-location.ts`
 * entschieden. Dieser Port liefert nur die rohen Fakten dazu; den Zugriff auf
 * die Dateien gibt der Zusammenbau (Adapter `adapters/node-files/git-files.ts`).
 */
import type { GitFacts } from '../../shared/git/git-location'

/** Der Zugriff auf die Dateien außerhalb der App. */
export type GitFiles = GitFacts

/**
 * Für die Worktrees einer Umgebung (worktree-management/08): dazu der echte
 * Pfad eines Ordners, ohne Verknüpfungen, damit der Ordner des Fensters und der
 * Hauptordner, den Git nennt, vergleichbar sind.
 */
export interface WorktreeFiles extends Pick<GitFacts, 'kind'> {
  /** Der Pfad ohne Verknüpfungen; nichts, wenn es ihn nicht gibt. */
  realPath(path: string): Promise<string | undefined>
  /**
   * Kopiert eine Datei an einen Ort außerhalb der Umgebung, etwa die Datei des
   * Tickets in einen neuen Worktree (worktree-management/04); legt fehlende
   * Ordner an und ersetzt eine vorhandene Datei. `false`, wenn es nicht ging.
   */
  copyFile(from: string, to: string): Promise<boolean>
}

/** Wie eine Datei der Vorbereitung ankam: kopiert, übersprungen (Verknüpfung, kein Datei, Ziel gibt es schon) oder gescheitert. */
export type PlainCopy = 'copied' | 'skipped' | 'failed'

/**
 * Für die Vorbereitung eines neuen Worktrees (worktree-management/06): die
 * Dateien des Projekts lesen, die sie steuern, und ignorierte Dateien aus dem
 * Hauptordner in den Worktree kopieren. Verknüpfungen folgt sie nie.
 */
export interface PreparationFiles {
  /** Eine kleine Textdatei des Projekts (bis 256 KB); nichts, wenn sie fehlt, größer oder kein Text ist. */
  readConfig(file: string): Promise<string | undefined>
  /** Alle Dateien unter `folder`, relativ mit `/`, ohne Verknüpfungen; nichts, wenn der Ordner nicht lesbar ist. */
  listFiles(folder: string): Promise<string[] | undefined>
  /** Kopiert eine einfache Datei; legt Ordner an, ersetzt nichts und folgt keiner Verknüpfung. */
  copyPlainFile(from: string, to: string): Promise<PlainCopy>
}
