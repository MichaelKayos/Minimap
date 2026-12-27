/**
 * Den halb angelegten Worktree verwerfen (worktree-management/17, Q42; auch
 * für das Abbrechen des Anlegens, worktree-management/19): Scheiterte
 * `worktree add`, steht der Ordner aber doch als Worktree, darf „Entfernen“
 * `git worktree remove --force` nutzen und danach den Branch mit `branch -D`
 * löschen, damit ein neues Anlegen denselben Namen bekommt. Nur, wenn frisch
 * alle drei Bedingungen gelten: in diesem Lauf von Minimap halb angelegt, als
 * eigener gemerkt, Branch ohne eigene Commits (`discardRefusal`); dazu lief
 * darin nie etwas: Startet dort eine Session oder Shell, vergisst Minimap ihn
 * als halb angelegt (`forget`), und `used` fragt frisch nach allem, was ihn
 * hält oder hielt, auch nach beendeten Sessions.
 */
import { discardRefusal, type DiscardIncompleteReason } from '../../shared/git/incomplete-worktree'
import { commitCountOf } from '../../shared/git/worktree-output'
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import { findWorktree, removeFolder, succeeded, type CleanUpSources } from './worktree-cleanup'
import type { WorktreeMemory } from './worktree-memory'

type DiscardResult =
  | { ok: true }
  | { ok: false; reason: DiscardIncompleteReason; gitMessage?: string; uncertain?: true }

/** Die Worktrees, die Minimap in diesem Lauf halb angelegt hat; nur im Speicher. */
export function createHalfCreated(platform: PathPlatform) {
  const half = new Map<string, string[]>()
  const has = (environmentPath: string, path: string) =>
    (half.get(environmentPath) ?? []).some((known) => sameFolder(known, path, platform))
  return {
    add(environmentPath: string, path: string): void {
      if (!has(environmentPath, path)) half.set(environmentPath, [...(half.get(environmentPath) ?? []), path])
    },
    has,
    forget(environmentPath: string, path: string): void {
      half.set(
        environmentPath,
        (half.get(environmentPath) ?? []).filter((known) => !sameFolder(known, path, platform))
      )
    }
  }
}
type HalfCreated = ReturnType<typeof createHalfCreated>

/**
 * Verwirft den halb angelegten Worktree `path`: frisch prüfen, die eigene
 * Sperre lösen, `worktree remove --force`, dann `branch -D`. Danach gilt er
 * als entfernt; bleibt nur der Branch, heißt das `branch-kept`.
 */
export async function discardIncomplete(
  environmentPath: string,
  path: string,
  sources: CleanUpSources,
  memory: Pick<WorktreeMemory, 'isOwn' | 'recall' | 'markRemoved'>,
  halfCreated: HalfCreated,
  used: (path: string) => Promise<boolean>
): Promise<DiscardResult> {
  const found = await findWorktree(environmentPath, path, sources)
  if ('reason' in found) return { ok: false, reason: found.reason }
  const { entry } = found
  const { branch } = entry
  const own = memory.isOwn(environmentPath, entry.path)
  const { base } = memory.recall(environmentPath, entry.path, branch)
  const counted = branch && base ? await sources.cli.countCommits(environmentPath, base, branch) : undefined
  const refusal = discardRefusal({
    halfCreated: halfCreated.has(environmentPath, entry.path),
    own,
    ahead: counted ? commitCountOf(counted) : undefined,
    used: await used(entry.path)
  })
  // Ohne Branch oder Basis ist er nicht der, den Minimap eben anlegte.
  if (refusal || !branch || !base) return { ok: false, reason: refusal ?? 'not-incomplete' }
  const check = async (folder: string): Promise<'used' | undefined> =>
    !halfCreated.has(environmentPath, folder) || (await used(folder)) ? 'used' : undefined
  const removed = await removeFolder(environmentPath, entry, own, sources, check, true)
  if (!removed.ok) return removed
  memory.markRemoved(environmentPath, [entry.path])
  halfCreated.forget(environmentPath, entry.path)
  if (await sources.protectRemoval?.(environmentPath, branch)) return { ok: false, reason: 'branch-kept' }
  const deleted = await sources.cli.forceDeleteBranch(environmentPath, branch)
  return succeeded(deleted) ? { ok: true } : { ok: false, reason: 'branch-kept' }
}
