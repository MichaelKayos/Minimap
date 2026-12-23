/**
 * Hält die Branch-Anzeige eines Fensters aktuell. Die App sieht regelmäßig nach
 * den paar Dateien, aus denen sich der Branch ergibt (`.git` und `HEAD`). So
 * merkt sie auch, wenn ein Repo entsteht oder verschwindet, und beobachtet nicht
 * das ganze Repo. Eine kurze Folge von Änderungen, etwa bei einem Rebase,
 * ergibt nur den Stand, den die Anzeige beim nächsten Nachsehen vorfindet.
 *
 * Bewusst nicht über den Port `FileWatcher` (performance/01): `.git` kann in jedem
 * Ordner über der Umgebung entstehen und als Datei auf einen Ordner anderswo
 * zeigen (Worktree, Submodul). Ein Wächter müsste jeden Ordner darüber und das
 * Ziel beobachten und bei jeder Änderung neu anhängen. Ein Zeitgeber je
 * Fenster, je Durchgang einige `stat` und das Lesen von `HEAD`; solange sich
 * nichts ändert, seltener (`poll`, architecture/91).
 */
import type { AbsolutePath } from '../../shared/brands'
import { git } from '../../shared/contract/git'
import { publish } from '../page/publish'
import type { Disposable } from '../ports/disposable'
import { WindowPart, type ScopeOf } from '../page/connection-scope'
import type { Connection } from '../ports/connection'
import type { GitFiles } from '../ports/git-files'
import { readGitBranch } from './branch'
import type { GitCheckoutWatch } from './checkout-watch'
import { poll } from '../../shared/util/follow'

/** So oft sieht die App nach dem Branch, solange sich etwas ändert. */
const CHECK_MS = 500

/** Meldet den Branch und danach jede Änderung. Gibt eine Funktion zum Beenden zurück. */
export function watchGitBranch(
  environmentPath: AbsolutePath,
  show: (branch: string | undefined) => void,
  files: GitFiles,
  checkMs = CHECK_MS
): () => void {
  const poller = poll<string | null>({
    // Ohne Repo `null`: Auch das meldet die Anzeige, das erste Mal immer.
    look: async () => (await readGitBranch(environmentPath, files)) ?? null,
    async apply(branch, live) {
      if (live()) show(branch ?? undefined)
      return true
    },
    ms: checkMs,
    // `readGitBranch` wirft nicht; was doch fliegt, kommt beim nächsten Mal wieder.
    failed: () => undefined
  })
  return () => poller.close()
}

/** Je Fenster läuft höchstens ein Wächter. Er endet mit dem Fenster. */
class BranchOfWindow implements Disposable {
  close: (() => void) | undefined

  dispose(): void {
    this.close?.()
    this.close = undefined
  }
}

/** Der Branch je Fenster: Der Zusammenbau baut das einmal, so teilen zwei Zusammenbauten keinen Teil (architecture/99). */
export function createBranchWatch(checkouts: Pick<GitCheckoutWatch, 'refreshGitCheckout'>) {
  const branches = new WindowPart<BranchOfWindow>()

  /** Ab jetzt zeigt das Fenster den Branch der Umgebung. Er kommt sofort, danach bei jeder Änderung. */
  function showGitBranch(environmentPath: AbsolutePath, contents: Connection, scopeOf: ScopeOf, files: GitFiles): void {
    const scope = scopeOf(contents)
    const watcher = branches.of(scope, () => new BranchOfWindow())
    watcher.dispose()
    // Eine Seite, die schon weg ist, bekommt keinen Wächter mehr.
    if (!scope.alive) return
    watcher.close = watchGitBranch(
      environmentPath,
      (branch) => {
        publish(contents, git.branch, branch ?? null)
        // Neuer Branch, neuer Zustand: nicht auf den nächsten Abstand warten.
        checkouts.refreshGitCheckout(contents, scopeOf)
      },
      files
    )
  }

  return {
    showGitBranch,
    /** Beendet die Wächter aller Fenster: mit dem Haupt-Teil der Erweiterung Git (architecture/130). */
    dispose: () => branches.dispose()
  }
}

export type BranchWatch = ReturnType<typeof createBranchWatch>
