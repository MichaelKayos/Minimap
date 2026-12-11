/** Gemeinsame Ersatzteile der Tests von `watchWorktrees` und `createWorktrees` (worktree-watch*.test.ts). */
import type { GitRun } from '@src/main/ports/git-cli'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { fakeWorktreeFiles } from '../../../fakes/worktree-files'

export const VERSION = gitOutput('git version 2.48.1.windows.1\n')
export const HEAD = gitOutput('d7d5b1d2bdd3804e9bdae2c103695137a670671a\n')
export const MAIN_HEAD = 'd7d5b1d2bdd3804e9bdae2c103695137a670671a'
export const CLEAN = gitOutput('# branch.oid abc\0# branch.head x\0')

/** `git worktree list --porcelain` für den Hauptordner `/repo` und seine Worktrees. */
export function listing(
  worktrees: { path: string; branch?: string; head?: string; locked?: boolean }[],
  main = '/repo'
): GitRun {
  const block = (path: string, branch: string | undefined, head = MAIN_HEAD, locked = false) =>
    `worktree ${path}\nHEAD ${head}\n${branch ? `branch refs/heads/${branch}` : 'detached'}\n` +
    (locked ? 'locked\n' : '')
  return gitOutput(
    [block(main, 'main'), ...worktrees.map((wt) => block(wt.path, wt.branch, wt.head, wt.locked))].join('\n') + '\n'
  )
}

/** Die Ordner, die es gibt; `links` nennt echte Pfade hinter Verknüpfungen. */
export const folders = (...paths: string[]) => fakeWorktreeFiles(paths)

export const commands = (cli: ReturnType<typeof fakeGitCli>, command: string) =>
  cli.calls.filter((call) => call.command === command).length

export const settle = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms))
