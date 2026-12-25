/**
 * Wo der Git-Ordner zu einem Ordner liegt, wird in `src/shared/git/git-location.ts`
 * entschieden. Dieser Port liefert nur die rohen Fakten dazu; den Zugriff auf
 * die Dateien gibt der Zusammenbau (Adapter `adapters/node-files/git-files.ts`).
 */
import type { GitFacts } from '../../shared/git/git-location'

/** Der Zugriff auf die Dateien außerhalb der App. */
export interface GitFiles extends GitFacts {
  replaceConflict?(
    root: string,
    path: string,
    before: string,
    after: string,
    validate: () => Promise<boolean>
  ): Promise<boolean>
  fileStamp?(root: string, path: string): Promise<string | undefined>
  recoveryFolder?(gitDir: string): Promise<string | undefined>
  secureFile?(root: string, folder: string, path: string, stamp: string): Promise<'saved' | 'changed' | 'refused'>
  bareHead?(
    url: string,
    lock: boolean
  ): Promise<
    { branch: string; id: string; held(): Promise<boolean>; release(keep?: boolean): Promise<boolean> } | undefined
  >
  /** Exklusive Arbeitsfassung des Index für den interaktiven Commit. */
  acquireIndex?(gitDir: string): Promise<{ path: string; finish(commit: boolean): Promise<boolean> } | undefined>
  /** Physische Zuordnung für schreibende Git-Aktionen, beim Dateiadapter immer vorhanden. */
  realPath?: WorktreeFiles['realPath']
  directoryId?: WorktreeFiles['directoryId']
  /** Änderungszeit einer Datei in Millisekunden (z. B. `FETCH_HEAD`, I7); nichts, wenn sie fehlt. */
  mtime?(path: string): Promise<number | undefined>
  /** Eine Textdatei bis `maxBytes`, ohne Verknüpfung am Ende (git/06, git-integration/08). */
  readTextLimited?(file: string, maxBytes: number): Promise<string | undefined>
  /** Eine Textdatei innerhalb von `root` bis `maxBytes`; folgt keiner Verknüpfung aus `root` hinaus und keiner am Ende. */
  readTextInside?(root: string, relative: string, maxBytes: number): Promise<string | undefined>
}

/**
 * Für die Worktrees einer Umgebung (worktree-management/08): dazu der echte
 * Pfad eines Ordners, ohne Verknüpfungen, damit der Ordner des Fensters und der
 * Hauptordner, den Git nennt, vergleichbar sind.
 */
export interface WorktreeFiles extends Pick<GitFacts, 'kind'> {
  detachModules?(path: string): Promise<boolean>
  /** Liest die vollständige neue Datei im Worktree, ohne Verweisen nach außen zu folgen. */
  readReviewFile?(
    root: string,
    relative: string,
    maxBytes: number
  ): Promise<{ text: string } | { reason: 'unreadable' | 'binary' | 'too-large' }>
  /** Der Pfad ohne Verknüpfungen; nichts, wenn es ihn nicht gibt. */
  realPath(path: string): Promise<string | undefined>
  /** Die Identität desselben Ordners bleibt über Umbenennungen seiner Dateien erhalten. */
  directoryId(path: string): Promise<string | undefined>
  /**
   * Der Anfang einer Datei innerhalb von `root`, höchstens `maxBytes`
   * (worktree-management/30); folgt keiner Verknüpfung aus `root` hinaus und
   * keiner am Ende. Nichts, wenn sie fehlt, keine Datei ist oder draußen liegt.
   */
  readStartInside(root: string, relative: string, maxBytes: number): Promise<FileStart | undefined>
  /**
   * Kopiert eine Datei in den Worktree `root`, etwa die Datei des Tickets in
   * einen neuen Worktree (worktree-management/04); legt fehlende Ordner an und
   * ersetzt eine vorhandene Datei. Führt das Ziel über eine Verknüpfung aus
   * `root` hinaus, kopiert es nichts.
   */
  copyFile(from: string, to: string, root: string): Promise<FileCopy>
}

/** Der Anfang einer Datei: ihr Text, `truncated`, wenn sie länger ist, oder `binary` (mit Nullbyte, wie Git es sieht). */
export type FileStart = { text: string; truncated: boolean } | 'binary'

/**
 * Wie eine Datei in einen Worktree kam: `copied`, oder warum nicht: `outside`
 * das Ziel (ein Ordner darüber oder die Datei selbst) führt über eine
 * Verknüpfung aus dem Worktree hinaus, `failed` lesen oder schreiben ging nicht.
 */
export type FileCopy = 'copied' | 'outside' | 'failed'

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
  /**
   * Kopiert eine einfache Datei; legt Ordner an, ersetzt nichts und folgt keiner
   * Verknüpfung. Mit `root` (dem Worktree) wird auch ein Ziel übersprungen, das
   * über eine Verknüpfung aus ihm hinausführt.
   */
  copyPlainFile(from: string, to: string, root?: string): Promise<PlainCopy>
}
