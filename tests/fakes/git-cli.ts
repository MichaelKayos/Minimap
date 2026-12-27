/**
 * Ersatz für den Port `GitCli` (ADR 0016, 0017): Antworten statt `git`. Ohne
 * Angabe fehlt `git`, wie auf einem Rechner ohne Git.
 */
import type { GitCli, GitRun } from '../../src/main/ports/git-cli'
import { WRITE_COMMANDS } from './git-write'

/** Die Befehle für Worktrees; jeder Aufruf landet mit seinen Argumenten in `calls`. */
type WorktreeCommand = Exclude<keyof GitCli, 'version' | 'status' | 'guarded' | 'effectiveRoot'>

type Answer<Args extends unknown[]> = GitRun | ((...args: Args) => GitRun)

type FakeGitAnswers = {
  version?: GitRun
  /** Die Antwort je Aufruf; eine Funktion für wechselnde Stände. */
  status?: GitRun | ((folder: string) => GitRun)
} & { [Command in WorktreeCommand]?: Answer<Parameters<GitCli[Command]>> }

const missing: GitRun = { reason: 'missing' }

export const gitOutput = (stdout: string, exitCode = 0): GitRun => ({ stdout, stderr: '', exitCode })

/** Jeder Befehl des Ports genau einmal; fehlt einer, scheitert das Übersetzen. */
const WORKTREE_COMMANDS = Object.keys({
  checkUpstream: true,
  upstream: true,
  fetch: true,
  fetchBranch: true,
  advanceBranch: true,
  remoteTip: true,
  fastForward: true,
  workflowSafe: true,
  workflowTip: true,
  workflowIndex: true,
  workflowCommit: true,
  workflowMerge: true,
  workflowRebase: true,
  head: true,
  headEntry: true,
  readBlob: true,
  currentBranch: true,
  pushRemotes: true,
  pushConfig: true,
  containsCommit: true,
  pushTargets: true,
  pushUrls: true,
  panelCommitInfo: true,
  panelCommitDelta: true,
  publishedRefs: true,
  setTracking: true,
  listBranches: true,
  addWorktree: true,
  listWorktrees: true,
  trackedInbox: true,
  countCommits: true,
  committedPaths: true,
  commitLog: true,
  branchPatch: true,
  openPatch: true,
  changedFiles: true,
  fileDiff: true,
  isMerged: true,
  sameContent: true,
  unlockWorktree: true,
  lockWorktree: true,
  removeWorktree: true,
  forceRemoveWorktree: true,
  deleteBranch: true,
  forceDeleteBranch: true,
  deleteBranchAt: true,
  pruneWorktrees: true,
  listIgnored: true,
  ...WRITE_COMMANDS,
  history: true,
  inspectRepository: true,
  mergedCommits: true,
  commitMessage: true,
  commitFiles: true,
  commitPatch: true,
  workingFiles: true,
  workingPatch: true,
  stagedDiff: true,
  stashList: true,
  stashFiles: true,
  localBranches: true,
  remoteBranches: true
} satisfies Record<WorktreeCommand, true>) as WorktreeCommand[]

export function fakeGitCli(
  answers: FakeGitAnswers = {}
): GitCli & { statusCalls: string[]; calls: { command: WorktreeCommand; args: unknown[] }[] } {
  const statusCalls: string[] = []
  const calls: { command: WorktreeCommand; args: unknown[] }[] = []
  const worktreeCommand =
    (command: WorktreeCommand) =>
    async (...args: unknown[]): Promise<GitRun> => {
      calls.push({ command, args })
      const answer = (answers[command] ?? missing) as Answer<unknown[]>
      return typeof answer === 'function' ? answer(...args) : answer
    }
  const commands = Object.fromEntries(WORKTREE_COMMANDS.map((command) => [command, worktreeCommand(command)]))
  return {
    ...(commands as Pick<GitCli, WorktreeCommand>),
    statusCalls,
    calls,
    version: async () => answers.version ?? missing,
    effectiveRoot: async (folder) => gitOutput(folder + '\n'),
    async status(folder) {
      statusCalls.push(folder)
      const answer = answers.status ?? missing
      return typeof answer === 'function' ? answer(folder) : answer
    }
  }
}
