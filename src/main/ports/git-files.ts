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
