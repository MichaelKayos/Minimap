/**
 * Die schreibenden Befehle des Ports `GitCli` (`ports/git-write.ts`, ADR 0022):
 * Argumente aus `writeArgs`, gestartet über die Plattform. Ohne Argumente
 * (unsicherer Name oder Pfad) startet kein `git`.
 */
import { writeArgs } from '../../../shared/git/action-args'
import { revisionArgs } from '../../../shared/git/revision-edit'
import { selectedPatch } from '../../../shared/git/partial-index'
import { withIndexPatch } from './native-index'
import { interactiveRebase } from './rebase'
import type { GitRun } from '../../ports/git-cli'
import type { GitWriteCommands } from '../../ports/git-write'
import type { HostPlatform } from '../../ports/host-platform'

/**
 * Commit und Fortsetzen starten Hooks des Nutzers (Lint, Tests), Wechseln und
 * Stash schreiben einen ganzen Checkout; darum großzügig wie bei Worktrees.
 */
const WRITE_TIMEOUT_MS = 300_000

const REFUSED: GitRun = { reason: 'refused' }

export function gitWriteOn(platform: Pick<HostPlatform, 'runGit'>): GitWriteCommands {
  const run = (repo: string, args: string[] | undefined): Promise<GitRun> =>
    args ? platform.runGit(args, { cwd: repo, timeoutMs: WRITE_TIMEOUT_MS }) : Promise.resolve(REFUSED)
  return {
    interactiveRebase: (repo, edit) => interactiveRebase(edit, (args) => run(repo, args)),
    async applySelection(repo, selection) {
      const patch = selectedPatch(selection)
      if (!patch) return REFUSED
      return (
        (await withIndexPatch(patch, (file) =>
          run(repo, [
            '--no-replace-objects',
            'apply',
            '--cached',
            '--recount',
            '--whitespace=nowarn',
            ...(selection.staged ? ['--reverse'] : []),
            '--',
            file
          ])
        )) ?? { reason: 'failed' }
      )
    },
    editRevision: (repo, edit) => run(repo, revisionArgs(edit)),
    stage: (repo, paths) => run(repo, writeArgs.stage(paths)),
    unstage: (repo, paths) => run(repo, writeArgs.unstage(paths)),
    switchBranch: (repo, branch) => run(repo, writeArgs.switchBranch(branch)),
    createBranch: (repo, branch) => run(repo, writeArgs.createBranch(branch)),
    trackBranch: (repo, remote, branch) => run(repo, writeArgs.trackBranch(remote, branch)),
    deleteLocalBranch: (repo, branch, force) => run(repo, writeArgs.deleteLocalBranch(branch, force)),
    restoreFiles: (repo, paths) => run(repo, writeArgs.restoreFiles(paths)),
    stashPush: (repo, message) => run(repo, writeArgs.stashPush(message)),
    stashDrop: (repo, index) => run(repo, writeArgs.stashDrop(index)),
    stashApply: (repo, hash) => run(repo, writeArgs.stashApply(hash)),
    abortOperation: (repo, operation) => run(repo, writeArgs.abortOperation(operation)),
    continueOperation: (repo, operation) => run(repo, writeArgs.continueOperation(operation))
  }
}
