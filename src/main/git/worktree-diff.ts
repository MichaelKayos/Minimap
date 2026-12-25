/**
 * Der Diff einer Datei aus der Ansicht eines Worktrees (worktree-management/30,
 * Q49, ADR 0016), nur lesend. Die Seite nennt nur Worktree, Vergleich und Pfad;
 * ob es die Datei gibt, ihren alten Pfad und ob Git sie kennt, entnimmt der
 * Hauptprozess seiner eigenen, frisch gelesenen Liste, bei einem Commit (34)
 * dessen Liste (`worktree-commits.ts`). Was dort nicht steht,
 * lehnt er ab, ohne `git diff` und ohne eine Datei zu lesen. Eine nicht
 * verfolgte Datei liest er selbst, nur innerhalb des Worktrees.
 */
import { addedFilePatch, BINARY_PATCH, cappedPatch, MAX_DIFF_LINES, MAX_PATCH_BYTES } from '../../shared/git/diff-lines'
import type { GitPatch } from '../../shared/git/git-bar'
import {
  changedFilesOf,
  MAX_DETAIL_FILES,
  type CommittedFile,
  type UncommittedFile
} from '../../shared/git/worktree-details'
import type { WorktreeDiff, WorktreeDiffReason, WorktreeDiffTarget } from '../../shared/git/worktree-diff'
import type { WorktreeEntry } from '../../shared/git/worktree-output'
import type { GitRun } from '../ports/git-cli'
import type { WorktreeCommits } from './worktree-commits'
import { findWorktree, type CleanUpSources } from './worktree-cleanup'
import { rangeOf, uncommittedIn } from './worktree-details'
import type { WorktreeMemory } from './worktree-memory'

type Refused = { ok: false; reason: WorktreeDiffReason }
type WorktreeDiffResult = ({ ok: true } & WorktreeDiff) | Refused
type Commits = Pick<WorktreeCommits, 'commitContent'>
type Memory = Pick<WorktreeMemory, 'recall'>
type Found = { main: WorktreeEntry | undefined; entry: WorktreeEntry }

const refuse = (reason: WorktreeDiffReason): Refused => ({ ok: false, reason })

/** Der Text eines gelungenen Laufs, begrenzt. */
const patchOf = (run: GitRun): GitPatch | undefined =>
  'reason' in run || run.exitCode !== 0 ? undefined : cappedPatch(run.stdout, MAX_DIFF_LINES)

/** Bei einer Umbenennung beide Pfade, sonst sähe Git nur eine neue Datei; eine Kopie ist neu, ihre Vorlage zählt nicht. */
export const pathsOf = ({ path, from, change }: Pick<CommittedFile | UncommittedFile, 'path' | 'from' | 'change'>) =>
  change === 'renamed' && from !== null ? [path, from] : [path]

/** Der Diff einer committeten Datei, mit Art und Zeilen aus ihrer Liste. */
function committedResult(file: CommittedFile, run: GitRun, range: WorktreeDiff['range']): WorktreeDiffResult {
  const patch = patchOf(run)
  if (!patch) return refuse('git')
  const { change, from, added, deleted } = file
  return { ok: true, ...patch, change, from, lines: { added, deleted }, range }
}

/** Eine committete Datei: der Branch gegen seine Abzweigung, im Hauptordner. */
async function branchDiff(
  environmentPath: string,
  path: string,
  found: Found,
  { cli }: CleanUpSources,
  memory: Memory
): Promise<WorktreeDiffResult> {
  const range = rangeOf(environmentPath, found, memory)
  // Ohne Basis hat die Ansicht keine solche Liste.
  if (!range) return refuse('unlisted')
  const listed = changedFilesOf(await cli.changedFiles(environmentPath, range.base, range.tip))
  if (!listed) return refuse('git')
  const file = listed.slice(0, MAX_DETAIL_FILES).find((one) => one.path === path)
  if (!file) return refuse('unlisted')
  const against = { base: range.base, branch: range.tip }
  return committedResult(file, await cli.fileDiff(environmentPath, against, pathsOf(file)), range)
}

/** Eine Datei eines Commits gegen seinen ersten Elter, im Hauptordner (worktree-management/34). */
async function commitDiff(
  environmentPath: string,
  worktree: string,
  hash: string,
  path: string,
  { cli }: CleanUpSources,
  commits: Commits
): Promise<WorktreeDiffResult> {
  const content = await commits.commitContent(environmentPath, worktree, hash)
  if (!content.ok) return content
  const file = content.files.find((one) => one.path === path)
  if (!file) return refuse('unlisted')
  return committedResult(file, await cli.commitPatch(environmentPath, hash, pathsOf(file)), null)
}

/** Eine nicht verfolgte Datei, ganz als hinzugefügt: `git diff` kennt sie nicht. */
async function untrackedPatch(folder: string, path: string, files: CleanUpSources['files']) {
  const start = await files.readStartInside(folder, path, MAX_PATCH_BYTES)
  if (start === undefined) return undefined
  if (start === 'binary') return { patch: BINARY_PATCH, truncated: false }
  const { patch, truncated } = cappedPatch(addedFilePatch(start.text), MAX_DIFF_LINES)
  return { patch, truncated: truncated || start.truncated }
}

/** Eine offene Änderung: die Arbeitskopie im Ordner gegen `HEAD`. */
async function uncommittedDiff(folder: string, path: string, sources: CleanUpSources): Promise<WorktreeDiffResult> {
  const listed = await uncommittedIn(folder, sources)
  if (!listed) return refuse('git')
  const file = listed.find((one) => one.path === path)
  // Ein ganz neuer Ordner (`name/`) steht als Ganzes in der Liste, ohne Diff.
  if (!file || file.path.endsWith('/')) return refuse('unlisted')
  const untracked = file.change === 'untracked'
  const patch = untracked
    ? await untrackedPatch(folder, file.path, sources.files)
    : patchOf(await sources.cli.fileDiff(folder, 'HEAD', pathsOf(file)))
  if (!patch) return refuse(untracked ? 'unreadable' : 'git')
  return { ok: true, ...patch, change: file.change, from: file.from, lines: null, range: null }
}

/** Der Diff der Datei `target` in der Umgebung, oder warum es keinen gibt. */
export async function worktreeDiff(
  environmentPath: string,
  { worktree, comparison, path }: WorktreeDiffTarget,
  sources: CleanUpSources,
  memory: Memory,
  commits: Commits
): Promise<WorktreeDiffResult> {
  if (worktree === null)
    return comparison.kind === 'uncommitted' ? uncommittedDiff(environmentPath, path, sources) : refuse('unlisted')
  // Ohne frische Liste: Ein Commit ändert sich nicht, und nur gezeigte gibt es einzeln.
  if (comparison.kind === 'commit')
    return commitDiff(environmentPath, worktree, comparison.hash, path, sources, commits)
  const found = await findWorktree(environmentPath, worktree, sources)
  if ('reason' in found) return refuse(found.reason)
  return comparison.kind === 'branch'
    ? branchDiff(environmentPath, path, found, sources, memory)
    : uncommittedDiff(found.entry.path, path, sources)
}
