/**
 * Wann der Beobachter der Worktrees gleich nachsieht (worktree-management/21):
 * Bewegt sich `HEAD` des Hauptordners (Commit, Merge, Branch-Wechsel) oder
 * eines Worktrees, schreibt Git das ins Reflog im Git-Ordner des Hauptordners:
 * `logs/HEAD` für den Hauptordner, `worktrees/<name>/logs/HEAD` für jeden
 * Worktree, dazu `HEAD` und `worktrees/<name>/HEAD` beim Branch-Wechsel. Ein
 * Wächter über genau diese Dateien ersetzt kein Nachsehen, er holt es nur vor.
 *
 * Bewusst nicht über die Wächter von Branch und Checkout (`branch-watch.ts`,
 * `checkout-watch.ts`): Der Branch bleibt bei einem Merge derselbe, der Zustand
 * des Checkouts kennt keinen Commit und fragt ohne Änderung nur alle 8 s.
 * Nicht beobachtet werden `index`, `objects`, `refs` und Sperrdateien: Das
 * eigene `git status` schreibt den Index, und ein Nachsehen löste sonst das
 * nächste aus.
 */
import type { FileWatch, FileWatcher, WatchRule } from '../ports/file-watcher'
import type { WorktreeFiles } from '../ports/git-files'
import type { Logger } from '../ports/logger'

/**
 * Unter dem Git-Ordner: `HEAD`, `logs/HEAD`, `worktrees/<name>/HEAD` und
 * `worktrees/<name>/logs/HEAD`. `logs/refs/…` fällt in Tiefe 2 heraus.
 */
export const REFLOG_RULE: WatchRule = {
  depth: 3,
  keep: [
    { depth: 0, name: 'HEAD' },
    { depth: 0, name: 'logs' },
    { depth: 0, name: 'worktrees' },
    { depth: 2, name: 'HEAD' },
    { depth: 2, name: 'logs' },
    { depth: 3, name: 'HEAD' }
  ]
}

/**
 * Beobachtet das Reflog im Git-Ordner des Hauptordners und ruft `changed` bei
 * jeder Bewegung, auch wenn Ereignisse verloren sein können (`rescan`). Ist
 * `.git` kein Ordner (etwa ein Verweis bei `--separate-git-dir`), beobachtet
 * er nichts: Dann bleibt es beim Abfrage-Takt.
 */
export async function watchReflog(
  environmentPath: string,
  { files, watcher }: { files: Pick<WorktreeFiles, 'kind'>; watcher: FileWatcher },
  changed: () => void
): Promise<FileWatch | undefined> {
  const gitDir = `${environmentPath}/.git`
  if ((await files.kind(gitDir)) !== 'directory') return undefined
  return watcher.watch(gitDir, REFLOG_RULE, (event) => {
    if (event.kind === 'touched' || event.kind === 'rescan') changed()
  })
}

/**
 * `watchReflog`, solange es einen Wächter gibt, beendet mit `close`, auch wenn
 * das Beobachten erst danach beginnt. Ohne Wächter nichts.
 */
export function followReflog(
  environmentPath: string,
  sources: { files: Pick<WorktreeFiles, 'kind'>; watcher?: FileWatcher | undefined; log: Pick<Logger, 'error'> },
  changed: () => void
): { close(): void } {
  let closed = false
  let watch: FileWatch | undefined
  const { files, watcher, log } = sources
  if (watcher)
    watchReflog(environmentPath, { files, watcher }, changed).then(
      (started) => {
        if (closed) started?.close()
        else watch = started
      },
      (error: unknown) => log.error('worktrees.reflog', error)
    )
  return {
    close() {
      closed = true
      watch?.close()
    }
  }
}
