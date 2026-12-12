/**
 * „Erneut versuchen“ nach einem Zeitlimit beim Entfernen (worktree-management/18):
 * Lief `git worktree remove` zu lange, kann der Ordner halb gelöscht sein; ein
 * neuer Versuch auf dem gewöhnlichen Weg fände ihn „nicht mehr sauber“ und
 * käme nie weiter. Nur für einen Worktree, dessen Entfernen in diesem Lauf von
 * Minimap am Zeitlimit endete (nur im Speicher), und nur, wenn frisch gilt:
 * Nichts hält ihn, und darin fehlen nur Dateien, die Git selbst eben löschte
 * (`retryStep`). Dann `worktree remove --force`; fehlt schon die Datei `.git`,
 * `worktree prune`, wenn es nur diesen Eintrag nimmt. ADR 0016.
 */
import { heldAtAll } from '../../shared/git/worktree-holds'
import { pruneCandidates } from '../../shared/git/worktree-cleanup'
import { onlyDeletions, retryStep } from '../../shared/git/timed-out-removal'
import type { WorktreeEntry } from '../../shared/git/worktree-output'
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import type { Disposable } from '../ports/disposable'
import type { BranchPlan } from './squash-branch'
import { removeFolder, succeeded, type CleanUpSources } from './worktree-cleanup'
import type { WorktreeGuard } from './worktree-holds'
import { listOf, NOT_MAIN } from './worktree-list'
import type { WorktreeMemory } from './worktree-memory'

type RetryResult =
  | { ok: true }
  | {
      ok: false
      reason: 'unknown' | 'git' | 'running' | 'changed' | 'remove-refused' | 'timeout'
      gitMessage?: string
      uncertain?: true
    }

/**
 * Die Worktrees, deren Entfernen in diesem Lauf am Zeitlimit endete, mit dem Plan für den Branch (beim Aufräumen)
 * und der Reservierung ihres Ordners (worktree-management/15): Sie bleibt, bis ein neuer Versuch sicher endet,
 * damit dort keine Shell startet, solange der Ordner halb gelöscht sein kann.
 */
export function createTimedOut(platform: PathPlatform) {
  const known: { environmentPath: string; path: string; plan: BranchPlan | null; reservation?: Disposable }[] = []
  const at = (environmentPath: string, path: string) =>
    known.findIndex((item) => item.environmentPath === environmentPath && sameFolder(item.path, path, platform))
  return {
    /** Merkt den Worktree; ohne neue Reservierung bleibt die gemerkte. */
    note(environmentPath: string, path: string, plan: BranchPlan | null, reservation?: Disposable): void {
      const index = at(environmentPath, path)
      const kept = index >= 0 ? known.splice(index, 1)[0]?.reservation : undefined
      if (kept && reservation && kept !== reservation) kept.dispose()
      const held = reservation ?? kept
      known.push({ environmentPath, path, plan, ...(held && { reservation: held }) })
    },
    /** Der gemerkte Plan; `undefined`: Sein Entfernen endete nicht am Zeitlimit. */
    planOf(environmentPath: string, path: string): BranchPlan | null | undefined {
      return known[at(environmentPath, path)]?.plan
    },
    /** Vergisst den Worktree und gibt seine Reservierung heraus, ohne sie freizugeben. */
    take(environmentPath: string, path: string): Disposable | undefined {
      const index = at(environmentPath, path)
      return index >= 0 ? known.splice(index, 1)[0]?.reservation : undefined
    },
    /** Vergisst den Worktree und gibt seinen Ordner frei. */
    forget(environmentPath: string, path: string): void {
      const index = at(environmentPath, path)
      if (index >= 0) known.splice(index, 1)[0]?.reservation?.dispose()
    }
  }
}

/** Nennt `git status` im Ordner nur gelöschte Dateien? Fehlt `.git`, startet kein `status` (es läse sonst ein Repo darüber). */
async function deletionsOnlyIn(entry: WorktreeEntry, linked: boolean, { cli }: CleanUpSources): Promise<boolean> {
  if (!linked) return false
  const run = await cli.status(entry.path)
  return succeeded(run) && 'stdout' in run && onlyDeletions(run.stdout)
}

/** Nähme `worktree prune` andere Einträge mit? Dieselbe Regel wie „Eintrag entfernen …“. */
async function otherPrunable(
  environmentPath: string,
  others: readonly WorktreeEntry[],
  { files }: CleanUpSources,
  memory: Pick<WorktreeMemory, 'isOwn'>
): Promise<boolean> {
  const entries = await Promise.all(
    others.map(async (entry) => ({
      ...entry,
      folder: (await files.kind(entry.path)) === 'directory',
      own: memory.isOwn(environmentPath, entry.path)
    }))
  )
  return pruneCandidates(entries).length > 0
}

/** `worktree prune` für den Worktree ohne `.git`; die eigene Sperre vorher gelöst, nach einem Nein wieder gesperrt. */
async function pruneOne(
  environmentPath: string,
  entry: WorktreeEntry,
  own: boolean,
  sources: CleanUpSources
): Promise<RetryResult> {
  const { cli, platform } = sources
  const unlocked = own && succeeded(await cli.unlockWorktree(environmentPath, entry.path))
  if (entry.locked && !unlocked) return { ok: false, reason: 'git' }
  const pruned = succeeded(await cli.pruneWorktrees(environmentPath))
  const after = await listOf(environmentPath, sources)
  const still =
    typeof after !== 'object' || after.linked.some((linked) => sameFolder(linked.path, entry.path, platform))
  if (pruned && !still) return { ok: true }
  if (unlocked) await cli.lockWorktree(environmentPath, entry.path)
  return { ok: false, reason: 'remove-refused' }
}

/**
 * Der neue Versuch nach dem Zeitlimit: frisch nachsehen, dann den Schritt aus
 * `retryStep`. Ist der Worktree danach weg, merkt das Gedächtnis ihn als entfernt.
 */
export async function retryRemoval(
  environmentPath: string,
  path: string,
  sources: CleanUpSources,
  memory: Pick<WorktreeMemory, 'isOwn' | 'markRemoved'>,
  guard: Pick<WorktreeGuard, 'holds'>
): Promise<RetryResult> {
  const list = await listOf(environmentPath, sources)
  if (list === undefined) return { ok: false, reason: 'git' }
  if (list === NOT_MAIN) return { ok: false, reason: 'unknown' }
  const entry = list.linked.find((linked) => sameFolder(linked.path, path, sources.platform))
  const others = list.linked.filter((linked) => linked !== entry)
  const linked = !!entry && (await sources.files.kind(`${entry.path}/.git`)) !== undefined
  const step = retryStep({
    listed: !!entry,
    linked,
    deletionsOnly: !!entry && (await deletionsOnlyIn(entry, linked, sources)),
    held: !!entry && heldAtAll(await guard.holds(entry.path)),
    otherPrunable: !!entry && (await otherPrunable(environmentPath, others, sources, memory))
  })
  if (step === 'running' || step === 'changed') return { ok: false, reason: step }
  const own = !!entry && memory.isOwn(environmentPath, entry.path)
  const result: RetryResult =
    step === 'done' || !entry
      ? { ok: true }
      : step === 'force'
        ? await removeFolder(environmentPath, entry, own, sources, true)
        : await pruneOne(environmentPath, entry, own, sources)
  if (result.ok) memory.markRemoved(environmentPath, [entry?.path ?? path])
  return result
}
