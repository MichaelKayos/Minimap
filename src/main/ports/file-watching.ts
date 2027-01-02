/**
 * Port „Ordnern und Dateien einer Umgebung folgen“ (dateien/95), ohne Fenster: Wer folgt, ist ein Abonnent, gleich ob
 * dahinter ein Fenster, die CLI oder ein Agent steht. Umgesetzt in `src/main/explorer/file-watching.ts`; den Dienst gibt es
 * über `EnvironmentServices` unter `fileWatching`. Endet die Umgebung, endet jedes Abonnement, und danach beginnt keines mehr.
 * Sonst endet eines nur mit seinem `dispose`: Wer den Dienst über `until` hält, beendet es, wenn sein Signal abbricht.
 */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { ExplorerListing, FilePreview } from '../../shared/explorer'
import type { Disposable } from './disposable'

/** Der Inhalt eines Ordners; ohne `entries`, wenn er fehlt oder nicht zu lesen ist. */
export type FolderListing = Omit<ExplorerListing, 'revision'>

/** Was die Vorschau einer Datei zeigt. Die Adresse eines Bilds entsteht erst dort, wo jemand es zeigt. */
export type PreviewRead = Exclude<FilePreview, { kind: 'image' }> | { kind: 'image' }

export interface FileWatching {
  /** Das Ende der Umgebung, auch wenn gerade keine Meldung ansteht. */
  readonly ended?: AbortSignal
  /** Der Inhalt des Ordners, ohne seine Unterordner, und danach jede Änderung. */
  folder(folder: EntryPath, on: (listing: FolderListing) => void): Disposable
  /**
   * Was die Vorschau dieser Datei zeigt, und danach jede Änderung. `folder`: der Worktree dieser Umgebung, aus dem sie
   * kommt, wenn es nicht ihr eigener Ordner ist; ihn findet der Hauptprozess, nie nennt ihn ein Aufrufer. Das Abonnement
   * hängt auch dann an dieser Umgebung, selbst wenn der Worktree daneben als eigene offen ist und schließt.
   */
  file(entry: EntryPath, on: (preview: PreviewRead) => void, folder?: AbsolutePath): Disposable
}
