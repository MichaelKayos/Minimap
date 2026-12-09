/**
 * Hält die Branch-Anzeige eines Fensters aktuell. Die App sieht regelmäßig nach
 * den paar Dateien, aus denen sich der Branch ergibt (`.git` und `HEAD`). So
 * merkt sie auch, wenn ein Repo entsteht oder verschwindet, und beobachtet nicht
 * das ganze Repo. Eine kurze Folge von Änderungen, etwa bei einem Rebase,
 * ergibt nur den Stand, den die Anzeige beim nächsten Nachsehen vorfindet.
 *
 * Bewusst nicht über den Port `FileWatcher` (technik/121): `.git` kann in jedem
 * Ordner über der Umgebung entstehen und als Datei auf einen Ordner anderswo
 * zeigen (Worktree, Submodul). Ein Wächter müsste jeden Ordner darüber und das
 * Ziel beobachten und bei jeder Änderung neu anhängen. Ein Zeitgeber je
 * Fenster, je Durchgang einige `stat` und das Lesen von `HEAD`.
 */
import { git } from '../../shared/contract/git'
import { publish } from '../page/publish'
import type { Disposable } from '../ports/disposable'
import { WindowPart, type ScopeOf } from '../page/window-scope'
import type { Page } from '../ports/page'
import type { GitFiles } from '../ports/git-files'
import { readGitBranch } from './branch'

/** So oft sieht die App nach dem Branch. */
const CHECK_MS = 500

/** Meldet den Branch und danach jede Änderung. Gibt eine Funktion zum Beenden zurück. */
export function watchGitBranch(
  environmentPath: string,
  show: (branch: string | undefined) => void,
  files: GitFiles,
  checkMs = CHECK_MS
): () => void {
  let closed = false
  let timer: NodeJS.Timeout | undefined
  let first = true
  let shown: string | undefined

  async function check(): Promise<void> {
    const branch = await readGitBranch(environmentPath, files)
    if (!closed && (first || branch !== shown)) {
      first = false
      shown = branch
      show(branch)
    }
    // Erst danach: So überholt kein Lesen das nächste.
    if (!closed) timer = setTimeout(() => void check(), checkMs)
  }
  void check()

  return () => {
    closed = true
    clearTimeout(timer)
  }
}

/** Je Fenster läuft höchstens ein Wächter. Er endet mit dem Fenster. */
class BranchOfWindow implements Disposable {
  close: (() => void) | undefined

  dispose(): void {
    this.close?.()
    this.close = undefined
  }
}

const branches = new WindowPart<BranchOfWindow>()

/** Ab jetzt zeigt das Fenster den Branch der Umgebung. Er kommt sofort, danach bei jeder Änderung. */
export function showGitBranch(environmentPath: string, contents: Page, scopeOf: ScopeOf, files: GitFiles): void {
  const scope = scopeOf(contents)
  const watcher = branches.of(scope, () => new BranchOfWindow())
  watcher.dispose()
  // Eine Seite, die schon weg ist, bekommt keinen Wächter mehr.
  if (!scope.alive) return
  watcher.close = watchGitBranch(
    environmentPath,
    (branch) => {
      if (!contents.isDestroyed()) publish(contents, git.branch, branch ?? null)
    },
    files
  )
}
