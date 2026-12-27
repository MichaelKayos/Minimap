/**
 * Die Gruppen `workflow` und `inbox` des Ports `Git` (architecture/134) über die Befehle von `GitCli`: Jeder Lauf wird
 * zu einem geschlossenen Ergebnis. Der Wert ist die Ausgabe, wenn `git` mit 0 endete; ein Grund von `GitRun` bleibt
 * derselbe, ein anderer Exit-Code heißt `exit`.
 */
import { changedFilesOf } from '../../shared/git/worktree-details'
import type { GitInbox, GitReason, GitResult, GitWorkflow } from '../ports/git'
import type { ConfirmedIndex, GitCli, GitRun } from '../ports/git-cli'

/** Die Ausgabe bei Exit 0, sonst der Grund. */
function stdoutOf(run: GitRun): GitResult<string> {
  if ('reason' in run) return { reason: run.reason }
  return run.exitCode === 0 ? { value: run.stdout } : { reason: 'exit' }
}

/** Erst den Befehl abwarten, dann die Ausgabe lesen. */
const read =
  <A extends unknown[]>(command: (...args: A) => Promise<GitRun>) =>
  async (...args: A): Promise<GitResult<string>> =>
    stdoutOf(await command(...args))

type WorkflowCommands = Pick<
  GitCli,
  | 'workflowSafe'
  | 'head'
  | 'currentBranch'
  | 'workflowTip'
  | 'remoteTip'
  | 'fetchBranch'
  | 'advanceBranch'
  | 'fastForward'
  | 'workflowIndex'
  | 'workflowCommit'
  | 'workflowMerge'
  | 'workflowRebase'
  | 'isMerged'
  | 'changedFiles'
  | 'status'
  | 'listWorktrees'
  | 'listIgnored'
>

/** Eine Einstellung des Rechners, des Kontos oder des Aufrufs, nicht des Repos (`git config --show-scope`). */
const OUTSIDE_REPO = /^(?:system|global|command)\t/

export function gitWorkflow(cli: WorkflowCommands): GitWorkflow {
  return {
    async safe(repo) {
      const run = await cli.workflowSafe(repo)
      if ('reason' in run) return { reason: run.reason }
      // Exit 1 ohne Ausgabe: Keine der gesperrten Einstellungen ist gesetzt (ADR 0021).
      if (run.exitCode !== 0) return { value: run.exitCode === 1 && !run.stdout }
      // Es zählt, was im Repo steht, auch je Worktree (`config.worktree`); alles Unbekannte sperrt.
      const lines = run.stdout.split(/\r?\n/).filter(Boolean)
      return { value: lines.length > 0 && lines.every((line) => OUTSIDE_REPO.test(line)) }
    },
    async head(repo) {
      const run = await cli.head(repo)
      // Exit 1: Es gibt noch keinen Commit (`rev-parse --verify --quiet HEAD`).
      return !('reason' in run) && run.exitCode === 1 ? { reason: 'no-commit' } : stdoutOf(run)
    },
    currentBranch: read((repo: string) => cli.currentBranch(repo)),
    tip: read((repo: string, branch: string) => cli.workflowTip(repo, branch)),
    remoteTip: read((repo: string, branch: string) => cli.remoteTip(repo, 'origin', branch)),
    fetchBranch: read((repo: string, branch: string) => cli.fetchBranch(repo, 'origin', branch)),
    advanceBranch: read((repo: string, branch: string) => cli.advanceBranch(repo, 'origin', branch)),
    fastForward: read((folder: string, commit: string) => cli.fastForward(folder, commit)),
    index: read((repo: string, head: string) => cli.workflowIndex(repo, head)),
    commit: read((repo: string, message: string, index: ConfirmedIndex, allowed: () => Promise<boolean>) =>
      cli.workflowCommit(repo, message, index, allowed)
    ),
    merge: read((repo: string, hash: string) => cli.workflowMerge(repo, hash)),
    rebase: read((repo: string, hash: string) => cli.workflowRebase(repo, hash)),
    async isMerged(repo, branch, base) {
      const run = await cli.isMerged(repo, branch, base)
      if ('reason' in run) return { reason: run.reason }
      if (run.exitCode === 0 || run.exitCode === 1) return { value: run.exitCode === 0 }
      return { reason: 'exit' }
    },
    async changedFiles(repo, base, branch) {
      const run = await cli.changedFiles(repo, base, branch)
      const read: GitResult<string, GitReason> = stdoutOf(run)
      if ('reason' in read) return read
      const files = changedFilesOf(run)
      return files ? { value: files } : { reason: 'unreadable' }
    },
    status: read((folder: string) => cli.status(folder)),
    listWorktrees: read((repo: string) => cli.listWorktrees(repo)),
    listIgnored: read((folder: string) => cli.listIgnored(folder))
  }
}

export function gitInbox(cli: Pick<GitCli, 'trackedInbox' | 'listWorktrees'>): GitInbox {
  return {
    trackedInbox: read((repo: string) => cli.trackedInbox(repo)),
    listWorktrees: read((repo: string) => cli.listWorktrees(repo))
  }
}
