/**
 * Hält die Branch-Anzeige eines Fensters aktuell. Die App sieht regelmäßig nach
 * den paar Dateien, aus denen sich der Branch ergibt (`.git` und `HEAD`). So
 * merkt sie auch, wenn ein Repo entsteht oder verschwindet, und beobachtet nicht
 * das ganze Repo. Eine kurze Folge von Änderungen, etwa bei einem Rebase,
 * ergibt nur den Stand, den die Anzeige beim nächsten Nachsehen vorfindet.
 */
import type { WebContents } from 'electron'
import { channels } from '../../shared/channels'
import { nodeGitFiles, readGitBranch, type GitFiles } from './branch'

/** So oft sieht die App nach dem Branch. */
const CHECK_MS = 500

/** Meldet den Branch und danach jede Änderung. Gibt eine Funktion zum Beenden zurück. */
export function watchGitBranch(
  environmentPath: string,
  show: (branch: string | undefined) => void,
  files: GitFiles = nodeGitFiles,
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

/** Je Fenster läuft höchstens ein Wächter. */
const closeByContents = new Map<WebContents, () => void>()

export function closeGitBranchOf(contents: WebContents): void {
  closeByContents.get(contents)?.()
  closeByContents.delete(contents)
}

/** Ab jetzt zeigt das Fenster den Branch der Umgebung. Er kommt sofort, danach bei jeder Änderung. */
export function showGitBranch(environmentPath: string, contents: WebContents): void {
  closeGitBranchOf(contents)
  closeByContents.set(
    contents,
    watchGitBranch(environmentPath, (branch) => {
      if (!contents.isDestroyed()) contents.send(channels.gitBranch, branch)
    })
  )
}
