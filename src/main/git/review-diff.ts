/** Nur vollständige Vergleiche der in der Worktree-Ansicht genannten Dateien (ADR 0023). */
import { createHash } from 'node:crypto'
import { addedFilePatch, diffLinesOf, MAX_PATCH_BYTES, type DiffView } from '../../shared/git/diff-lines'
import { reviewPath, type ReviewDiff, type ReviewDiffRequest } from '../../shared/git/review-diff'
import { isSafeRefName } from '../../shared/git/ref-name'
import type { WorktreeDetails } from '../../shared/git/worktree-details'
import type { GitRun } from '../ports/git-cli'
import type { CleanUpSources } from './worktree-cleanup'

type Sources = Pick<CleanUpSources, 'cli' | 'files'>
export interface ReviewSnapshot extends Pick<WorktreeDetails, 'files' | 'uncommitted'> {
  base: string | null
  branch: string | null
  id: string | undefined
}
const unreadable = { reason: 'unreadable' } as const
const large = { reason: 'too-large' } as const
const MAX_LINES = 5000

/** Fehlt das Ende eines Abschnitts trotz ganzer letzter Zeile? */
function complete(hunk: DiffView['hunks'][number]): boolean {
  const ranges = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(hunk.header)
  if (!ranges) return false
  const old = hunk.lines.filter((line) => line.old !== null).length
  const next = hunk.lines.filter((line) => line.new !== null).length
  return old === Number(ranges[1] ?? 1) && next === Number(ranges[2] ?? 1)
}

/** Alle Patchzeilen einschließlich der Köpfe zählen. Ein großes Ergebnis nie erst aufteilen. */
function withinLimit(text: string, limit: number): boolean {
  let lines = 0
  for (let at = text.indexOf('\n'); at >= 0; at = text.indexOf('\n', at + 1)) {
    if (++lines > limit) return false
  }
  return true
}

export function reviewPatch(patch: string, source = patch): ReviewDiff {
  if (patch !== '' && !patch.endsWith('\n')) return large
  if (Buffer.byteLength(patch) > MAX_PATCH_BYTES || !withinLimit(patch, MAX_LINES)) return large
  const view = diffLinesOf(patch)
  if (view.binary) return { reason: 'binary' }
  if (!view.hunks.every(complete) || (!view.hunks.length && patch.includes('\n+++ '))) return large
  return { ...view, stamp: createHash('sha256').update(source).digest('hex') }
}

function fromGit(run: GitRun): ReviewDiff {
  if ('reason' in run || run.exitCode !== 0) return unreadable
  return reviewPatch(run.stdout)
}

async function newFile({ files }: Sources, path: string, file: string): Promise<ReviewDiff> {
  const read = await files.readReviewFile?.(path, file, MAX_PATCH_BYTES)
  if (!read) return unreadable
  if ('reason' in read) return read
  if (!withinLimit(read.text, MAX_LINES - 1)) return large
  return reviewPatch(addedFilePatch(read.text), read.text)
}

async function branchDiff(repo: string, snapshot: ReviewSnapshot, file: string, { cli }: Sources): Promise<ReviewDiff> {
  const { base, branch } = snapshot
  if (!base || !branch || !isSafeRefName(base) || !isSafeRefName(branch)) return { reason: 'unknown-base' }
  const change = snapshot.files?.find((entry) => entry.path === file)
  if (!change) return unreadable
  if (change.from !== null && !reviewPath(change.from)) return unreadable
  return fromGit(await cli.branchPatch(repo, base, branch, change.from ? [file, change.from] : [file]))
}

/** Kontext und Dateiansicht nur für denselben Worktree und einen freigegebenen Pfad. */
export async function readWorktreeText(
  { path, file, source }: ReviewDiffRequest,
  snapshot: ReviewSnapshot | undefined,
  files: Sources['files']
) {
  if (!snapshot?.id || (await files.directoryId(path)) !== snapshot.id) return { reason: 'unknown-worktree' } as const
  const list = source === 'committed' ? snapshot.files : snapshot.uncommitted
  const change = list?.find((row) => row.path === file)
  if (!change || change.change === 'deleted' || !reviewPath(file)) return unreadable
  const answer = await files.readReviewFile?.(path, file, MAX_PATCH_BYTES)
  if (!answer) return unreadable
  if ('text' in answer && !withinLimit(answer.text, MAX_LINES)) return large
  return answer
}

export async function readReviewDiff(
  repo: string,
  { path, file, source }: ReviewDiffRequest,
  snapshot: ReviewSnapshot | undefined,
  sources: Sources
): Promise<ReviewDiff> {
  if (!snapshot) return { reason: 'unknown-worktree' }
  if (!reviewPath(file)) return unreadable
  if (source === 'committed') return branchDiff(repo, snapshot, file, sources)
  const change = snapshot.uncommitted?.find((entry) => entry.path === file)
  if (!change) return unreadable
  if (!snapshot.id || (await sources.files.directoryId(path)) !== snapshot.id) return { reason: 'unknown-worktree' }
  if (change.change === 'untracked') return newFile(sources, path, file)
  if (change.from !== null && !reviewPath(change.from)) return unreadable
  return fromGit(await sources.cli.openPatch(path, change.from ? [file, change.from] : [file]))
}
