/**
 * Was in einem Worktree passiert ist (worktree-management/16): für die Ansicht
 * eines Worktrees die Commits seines Branches seit der Abzweigung, die dort
 * committeten Dateien, was noch offen ist, und wie weit er der Basis voraus
 * und hinterher ist. Nur lesend (ADR 0016, Zweck „Zustand“); alles beginnt
 * mit einem frischen `git worktree list` wie beim Aufräumen. Was Git zu einem
 * Teil nicht lesbar sagt, fehlt einzeln (`null`); nur ohne Worktree gibt es
 * einen Grund statt der Ansicht.
 */
import {
  changedFilesOf,
  commitLogOf,
  MAX_DETAIL_FILES,
  uncommittedOf,
  type WorktreeDetails,
  type WorktreeDetailsReason
} from '../../shared/git/worktree-details'
import { commitCountOf } from '../../shared/git/worktree-output'
import type { GitCli, GitRun } from '../ports/git-cli'
import { findWorktree, type CleanUpSources } from './worktree-cleanup'
import type { WorktreeMemory } from './worktree-memory'

type WorktreeDetailsResult = ({ ok: true } & WorktreeDetails) | { ok: false; reason: WorktreeDetailsReason }

/** Was `git status` im Ordner sagt; `undefined`, wenn nichts Lesbares. */
async function statusIn(folder: string, cli: GitCli) {
  const run = await cli.status(folder)
  return 'reason' in run || run.exitCode !== 0 ? undefined : uncommittedOf(run.stdout)
}

/** Der Hauptordner (Q29): Er hat keine Basis, also nur seinen Commit und was offen ist. */
async function mainFolderDetails(environmentPath: string, cli: GitCli): Promise<WorktreeDetailsResult> {
  const status = await statusIn(environmentPath, cli)
  if (!status) return { ok: false, reason: 'git' }
  return {
    ok: true,
    head: status.head,
    locked: false,
    ahead: null,
    behind: null,
    commits: null,
    files: null,
    fileCount: 0,
    uncommitted: status.files
  }
}

const NOTHING: Promise<GitRun> = Promise.resolve({ reason: 'missing' })

/**
 * Die Ansicht des Worktrees `path`, oder mit `null` die des Hauptordners. Die
 * Basis wie beim Zustand: die gemerkte, sonst der Branch des Hauptordners;
 * ohne Branch misst sie am Commit. Fehlt der Ordner, startet kein `status`
 * (Git scheiterte dort wie ein fehlendes Programm).
 */
export async function worktreeDetails(
  environmentPath: string,
  path: string | null,
  sources: CleanUpSources,
  memory: Pick<WorktreeMemory, 'recall' | 'isOwn'>
): Promise<WorktreeDetailsResult> {
  const { cli } = sources
  if (path === null) return mainFolderDetails(environmentPath, cli)
  const found = await findWorktree(environmentPath, path, sources)
  if ('reason' in found) return { ok: false, reason: found.reason }
  const { main, entry } = found
  const folder = (await sources.files.kind(entry.path)) === 'directory'
  const base = memory.recall(environmentPath, entry.path, entry.branch).base ?? main?.branch ?? null
  const tip = entry.branch ?? entry.head
  const range = base && tip ? { base, tip } : undefined
  const [status, log, diff, ahead, behind] = await Promise.all([
    folder ? statusIn(entry.path, cli) : undefined,
    range ? cli.commitLog(environmentPath, range.base, range.tip) : NOTHING,
    range ? cli.changedFiles(environmentPath, range.base, range.tip) : NOTHING,
    range ? cli.countCommits(environmentPath, range.base, range.tip) : NOTHING,
    range ? cli.countCommits(environmentPath, range.tip, range.base) : NOTHING
  ])
  const files = changedFilesOf(diff)
  return {
    ok: true,
    head: entry.head,
    // Minimap sperrt jeden Worktree, den sie anlegt: Erwähnenswert ist nur eine fremde Sperre.
    locked: entry.locked && !memory.isOwn(environmentPath, entry.path),
    ahead: commitCountOf(ahead) ?? null,
    behind: commitCountOf(behind) ?? null,
    commits: commitLogOf(log) ?? null,
    files: files?.slice(0, MAX_DETAIL_FILES) ?? null,
    fileCount: files?.length ?? 0,
    uncommitted: status?.files ?? null
  }
}
