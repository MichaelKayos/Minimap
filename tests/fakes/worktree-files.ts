/**
 * Ersatz für den Port `WorktreeFiles` (worktree-management/04, 08, 11): die
 * Ordner, die es gibt, echte Pfade hinter Verknüpfungen (`links`) und eine
 * Kopie, die mitschreibt, statt etwas zu kopieren.
 */
import type { FileCopy, WorktreeFiles } from '../../src/main/ports/git-files'

interface FakeWorktreeFiles extends WorktreeFiles {
  /** Verknüpfungen: Pfad → echter Pfad; sie gelten als Ordner. */
  links: Record<string, string>
  /** Jede Kopie mit Quelle, Ziel und Worktree. */
  copies: { from: string; to: string; root: string }[]
}

/**
 * `folders`: die Ordner, die es gibt; `'all'`: jeder Pfad ist ein Ordner und
 * sein eigener echter Pfad. `copy`: was jede Kopie meldet (ab Werk `copied`).
 */
export function fakeWorktreeFiles(
  folders: readonly string[] | 'all',
  { copy = 'copied' }: { copy?: FileCopy } = {}
): FakeWorktreeFiles {
  const links: Record<string, string> = {}
  const copies: FakeWorktreeFiles['copies'] = []
  const exists = (entry: string) => folders === 'all' || folders.includes(entry)
  return {
    links,
    copies,
    kind: async (entry) => (exists(entry) || entry in links ? 'directory' : undefined),
    directoryId: async (entry) => (exists(entry) ? entry : undefined),
    realPath: async (entry) => links[entry] ?? (exists(entry) ? entry : undefined),
    async copyFile(from, to, root) {
      copies.push({ from, to, root })
      return copy
    }
  }
}
