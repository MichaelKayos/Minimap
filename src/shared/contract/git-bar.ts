/**
 * Vertrag für die Git-Leiste (git/06, ADR 0022): nur Anfragen, die lesen. Was
 * sich ändert, meldet schon `git.checkout`; die Leiste fragt dann neu.
 */
import * as v from 'valibot'
import { historyScope, inspection, comparison } from '../git/explore'
import type { BranchesInfo, LocalBranch, RemoteBranchInfo } from '../git/branches'
import type { CommitDetails } from '../git/commit-details'
import { GIT_BAR_REASONS, WORKING_DIFF_KINDS, type GitDiffTarget } from '../git/git-bar'
import { HISTORY_PAGE, MAX_HISTORY_COMMITS, type History, type HistoryCommit } from '../git/history'
import type { Stash, StashFiles } from '../git/stashes'
import { commitReview } from './git-actions'
import type { WorkingState } from '../git/working-changes'
import type { GitSyncInfo } from '../git/remotes'
import { FILE_CHANGES, STAGINGS, UNCOMMITTED_CHANGES } from '../git/worktree-details'
import { filledPath, fullHash as hash } from './values'
import { none, request, schemaOf } from './define'

const count = v.pipe(v.number(), v.integer(), v.minValue(0))
const lines = v.nullable(count)
const time = v.pipe(v.number(), v.minValue(0))
const lineCount = v.nullable(v.object({ added: lines, deleted: lines }))
const from = v.nullable(filledPath)

const failed = v.object({ ok: v.literal(false), reason: v.picklist(GIT_BAR_REASONS) })

const workingState = schemaOf<WorkingState>()(
  v.object({
    mergeSubject: v.exactOptional(v.string()),
    rebasePause: v.exactOptional(v.object({ split: v.boolean(), stamp: v.string() })),
    review: v.exactOptional(commitReview),
    head: v.nullable(v.string()),
    branch: v.nullable(v.string()),
    upstream: v.nullable(v.string()),
    changes: v.array(
      v.object({
        path: v.string(),
        from: v.nullable(v.string()),
        change: v.picklist(UNCOMMITTED_CHANGES),
        staging: v.picklist(STAGINGS),
        staged: lineCount,
        unstaged: lineCount
      })
    )
  })
)

const historyCommit = schemaOf<HistoryCommit>()(
  v.object({
    hash: v.string(),
    parents: v.array(v.string()),
    author: v.string(),
    time,
    subject: v.string(),
    refs: v.array(v.string())
  })
)

const history = schemaOf<History>()(
  v.object({
    line: v.array(
      v.object({
        ...historyCommit.entries,
        merged: v.nullable(v.object({ commits: v.array(historyCommit), count: v.nullable(count) }))
      })
    ),
    more: v.boolean()
  })
)

const commitDetails = schemaOf<CommitDetails>()(
  v.object({
    hash: v.string(),
    parents: v.array(v.string()),
    author: v.string(),
    time,
    subject: v.string(),
    body: v.string(),
    files: v.array(
      v.object({
        path: v.string(),
        from: v.nullable(v.string()),
        change: v.picklist(FILE_CHANGES),
        added: lines,
        deleted: lines
      })
    ),
    fileCount: count
  })
)

const proof = v.exactOptional(v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/)))
const stash = schemaOf<Stash>()(
  v.object({
    index: count,
    proof,
    hash,
    untracked: v.nullable(hash),
    branch: v.nullable(v.string()),
    message: v.nullable(v.string()),
    time
  })
)

const stashFiles = schemaOf<StashFiles>()(
  v.object({
    files: v.array(v.object({ ...commitDetails.entries.files.item.entries, untracked: v.boolean() })),
    fileCount: count
  })
)

const localBranch = schemaOf<LocalBranch>()(
  v.object({
    name: v.string(),
    current: v.boolean(),
    upstream: v.nullable(v.string()),
    ahead: count,
    behind: count,
    time,
    worktree: v.nullable(v.string())
  })
)

const remoteBranch = schemaOf<RemoteBranchInfo>()(
  v.object({
    proof,
    tip: v.exactOptional(hash),
    name: v.string(),
    time,
    author: v.string(),
    subject: v.string()
  })
)

const branchesInfo = schemaOf<BranchesInfo>()(
  v.object({
    local: v.array(localBranch),
    remote: v.array(remoteBranch),
    manager: v.exactOptional(v.object({ host: v.string(), url: v.string() })),
    defaultRemote: v.nullable(v.string())
  })
)

/** Welcher Diff: eine Datei eines Commits, im Arbeitsordner oder in einem Stash. */
export const gitDiffTarget = schemaOf<GitDiffTarget>()(
  v.variant('kind', [
    v.object({ kind: v.literal('commit'), hash, path: filledPath, from }),
    v.object({ kind: v.picklist(WORKING_DIFF_KINDS), path: filledPath, from }),
    v.object({ kind: v.literal('stash'), index: count, hash, path: filledPath, from })
  ])
)

export const gitBar = {
  compare: request('git-bar.compare', {
    in: comparison,
    out: v.variant('ok', [
      v.object({
        ok: v.literal(true),
        base: hash,
        tip: hash,
        files: commitDetails.entries.files,
        fileCount: count,
        patch: v.string(),
        truncated: v.boolean()
      }),
      failed
    ]),
    reads: true
  }),
  inspect: request('git-bar.inspect', {
    in: inspection,
    out: v.variant('ok', [
      v.object({ ok: v.literal(true), text: v.string(), truncated: v.boolean(), entry: v.exactOptional(filledPath) }),
      failed
    ]),
    reads: true
  }),
  /** Branch, Upstream und die Dateien im Arbeitsordner („Änderungen“). */
  workingState: request('git-bar.working-state', {
    in: none,
    out: v.variant('ok', [v.object({ ok: v.literal(true), ...workingState.entries }), failed]),
    reads: true
  }),
  /**
   * Die ersten `count` Commits der Linie des aktuellen Branches, an jedem Merge,
   * was er hereinholte (höchstens `MAX_MERGED_COMMITS`, mit der Zahl aller).
   */
  history: request('git-bar.history', {
    in: v.object({
      scope: v.exactOptional(historyScope),
      count: v.optional(v.pipe(count, v.minValue(1), v.maxValue(MAX_HISTORY_COMMITS)), HISTORY_PAGE)
    }),
    out: v.variant('ok', [v.object({ ok: v.literal(true), ...history.entries }), failed]),
    reads: true
  }),
  /** Nachricht, Autor, Zeit und Dateien eines Commits. */
  commit: request('git-bar.commit', {
    in: v.object({ hash }),
    out: v.variant('ok', [v.object({ ok: v.literal(true), ...commitDetails.entries }), failed]),
    reads: true
  }),
  /** Der Text des Diffs einer Datei; `truncated`, wenn er gekürzt ist. */
  diff: request('git-bar.diff', {
    in: gitDiffTarget,
    out: v.variant('ok', [v.object({ ok: v.literal(true), patch: v.string(), truncated: v.boolean() }), failed]),
    reads: true
  }),
  /** Die Stashes, neueste zuerst (git-integration/10). */
  stashes: request('git-bar.stashes', {
    in: none,
    out: v.variant('ok', [v.object({ ok: v.literal(true), stashes: v.array(stash) }), failed]),
    reads: true
  }),
  /** Die Dateien eines Stashes; `untracked` sein Commit der nicht verfolgten Dateien. */
  stashFiles: request('git-bar.stash-files', {
    in: v.object({ hash, untracked: v.nullable(hash) }),
    out: v.variant('ok', [v.object({ ok: v.literal(true), ...stashFiles.entries }), failed]),
    reads: true
  }),
  /** Zeitpunkt des letzten Fetch (`FETCH_HEAD`) und bekannte Remotes aus `.git/config` (git-integration/08). */
  syncInfo: request('git-bar.sync-info', {
    in: none,
    out: v.variant('ok', [
      v.object({
        ok: v.literal(true),
        ...schemaOf<GitSyncInfo>()(
          v.object({
            fetchedAt: v.nullable(time),
            remotes: v.array(v.string()),
            shallow: v.exactOptional(v.literal(true))
          })
        ).entries
      }),
      failed
    ]),
    reads: true
  }),
  /** Lokale Branches und Branches auf `origin` (Stand des letzten Fetch, git-integration/11). */
  branches: request('git-bar.branches', {
    in: none,
    out: v.variant('ok', [v.object({ ok: v.literal(true), ...branchesInfo.entries }), failed]),
    reads: true
  })
}
