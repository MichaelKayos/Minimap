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
import { unstagedDeletions, retryStep } from '../../shared/git/timed-out-removal'
import type { WorktreeEntry } from '../../shared/git/worktree-output'
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import type { Disposable } from '../ports/disposable'
import type { BranchPlan } from './squash-branch'
import { removeFolder, succeeded, type CleanUpSources } from './worktree-cleanup'
import { checkUse, type RemovalGuard, type WorktreeGuard } from './worktree-holds'
import { listOf, NOT_MAIN } from './worktree-list'
import type { WorktreeMemory } from './worktree-memory'

type RetryResult =
  | { ok: true }
  | {
      ok: false
      reason: 'unknown' | 'git' | 'running' | 'changed' | 'remove-refused' | 'timeout' | 'pr-protected'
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

/** Der vollständige Status zum Vergleich vor `--force`, einschließlich Branch und Commit. */
async function removalStatus(path: string, { cli }: CleanUpSources): Promise<string | undefined> {
  const run = await cli.status(path, 'removal')
  return succeeded(run) && 'stdout' in run ? run.stdout : undefined
}

/**
 * Während Entsperren und Sessionprüfung kann eine Datei dazukommen. Unmittelbar
 * vor dem Erzwingen muss Git noch genau denselben Stand melden. Ohne .git würde
 * der Status ein Repo darüber lesen. Die Ordnerreservierung hält Starts fern.
 */
function checkForcedRetry(guard: RemovalGuard, sources: CleanUpSources, expected: string | undefined) {
  return async (path: string): Promise<'running' | 'changed' | undefined> => {
    if (heldAtAll(await guard.holds(path))) return 'running'
    if (!expected || !(await sources.files.kind(`${path}/.git`))) return 'changed'
    if ((await removalStatus(path, sources)) !== expected) return 'changed'
    return guard.startingIn(path) ? 'running' : undefined
  }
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
  sources: CleanUpSources,
  guard: Pick<WorktreeGuard, 'holds'>
): Promise<RetryResult> {
  const { cli } = sources
  const unlocked = own && succeeded(await cli.unlockWorktree(environmentPath, entry.path))
  if (entry.locked && !unlocked) return { ok: false, reason: 'git' }
  let removed = false
  try {
    if (own && heldAtAll(await guard.holds(entry.path))) return { ok: false, reason: 'running' }
    removed = await pruneAndVerify(environmentPath, entry.path, sources)
    return removed ? { ok: true } : { ok: false, reason: 'remove-refused' }
  } finally {
    if (unlocked && !removed) await cli.lockWorktree(environmentPath, entry.path)
  }
}

async function pruneAndVerify(environmentPath: string, path: string, sources: CleanUpSources): Promise<boolean> {
  const pruned = succeeded(await sources.cli.pruneWorktrees(environmentPath))
  const after = await listOf(environmentPath, sources)
  return (
    pruned && typeof after === 'object' && !after.linked.some((entry) => sameFolder(entry.path, path, sources.platform))
  )
}

interface RetryContext {
  environmentPath: string
  sources: CleanUpSources
  memory: Pick<WorktreeMemory, 'isOwn'>
  guard: RemovalGuard
}

/** Ohne .git würde ein Status das übergeordnete Repo lesen. Dann prüfen wir stattdessen, was prune erfasst. */
async function inspectRetry(
  { environmentPath, sources, memory }: RetryContext,
  entry: WorktreeEntry | undefined,
  others: readonly WorktreeEntry[]
) {
  const linked = !!entry && (await sources.files.kind(`${entry.path}/.git`)) !== undefined
  const status = linked ? await removalStatus(entry.path, sources) : undefined
  const affectsOthers = !!entry && !linked && (await otherPrunable(environmentPath, others, sources, memory))
  return { linked, status, affectsOthers }
}

/** Nach der Sessionprüfung ohne weiteres Warten den gewählten Schritt beginnen. */
async function applyRetry(
  { environmentPath, sources, memory, guard }: RetryContext,
  entry: WorktreeEntry | undefined,
  step: ReturnType<typeof retryStep>,
  status: string | undefined
): Promise<RetryResult> {
  if (step === 'running' || step === 'changed') return { ok: false, reason: step }
  if (step === 'done' || !entry) return { ok: true }
  const own = memory.isOwn(environmentPath, entry.path)
  if (step === 'prune') return pruneOne(environmentPath, entry, own, sources, guard)
  const check = step === 'force' ? checkForcedRetry(guard, sources, status) : checkUse(guard)
  return removeFolder(environmentPath, entry, own, sources, check, step === 'force')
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
  guard: RemovalGuard
): Promise<RetryResult> {
  const list = await listOf(environmentPath, sources)
  if (list === undefined) return { ok: false, reason: 'git' }
  if (list === NOT_MAIN) return { ok: false, reason: 'unknown' }
  const entry = list.linked.find((linked) => sameFolder(linked.path, path, sources.platform))
  const others = list.linked.filter((linked) => linked !== entry)
  const context = { environmentPath, sources, memory, guard }
  const { linked, status, affectsOthers } = await inspectRetry(context, entry, others)
  const step = retryStep({
    listed: !!entry,
    linked,
    otherPrunable: affectsOthers,
    deletions: status ? unstagedDeletions(status) : null,
    // Zuletzt nach den Sessions sehen: Schon während des Status kann eine starten.
    held: !!entry && heldAtAll(await guard.holds(entry.path))
  })
  const result = await applyRetry(context, entry, step, status)
  if (result.ok) memory.markRemoved(environmentPath, [entry?.path ?? path])
  return result
}
