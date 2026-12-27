/** Port `SandboxGit` mit `git` (ADR 0048, Abschnitt „Git“). */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { HostPlatform } from '../../ports/host-platform'
import type { SandboxGit } from '../../ports/sandbox-git'
import { codeOf } from '../node-files/write'
import { oid } from './publish-status'
import { NEUTRAL, refusalOf } from './sandbox-run'
import { readSandboxState } from './sandbox-state'

const TIMEOUT_MS = 30_000

export function sandboxGit(platform: Pick<HostPlatform, 'runGit'>): SandboxGit {
  return {
    async ready() {
      const run = await platform.runGit(['--version'], { timeoutMs: TIMEOUT_MS })
      return !('reason' in run) && run.exitCode === 0
    },
    async repair(folder, worktrees) {
      // Das Repository steht fest wie beim Lesen des Stands; mit vollem Pfad, denn Git schreibt ihn in die Worktrees.
      const main = [`--git-dir=${join(folder, '.git')}`, `--work-tree=${folder}`, '-c', 'core.longpaths=true']
      const args = [...main, ...NEUTRAL, 'worktree', 'repair', '--', ...worktrees]
      return refusalOf('worktree repair', await platform.runGit(args, { cwd: folder, timeoutMs: TIMEOUT_MS }))
    },
    state: (folder, options) => readSandboxState(platform, folder, options),
    async firstCommit(folder, { message, excluded }) {
      const git = (...args: string[]) => platform.runGit([...NEUTRAL, ...args], { cwd: folder, timeoutMs: TIMEOUT_MS })
      const created = refusalOf('init', await git('init', '--quiet', '--initial-branch=main', '--template='))
      if (created) return created
      try {
        // Ohne Vorlage fehlt der Ordner `info`.
        await mkdir(join(folder, '.git', 'info'), { recursive: true })
        await writeFile(join(folder, '.git', 'info', 'exclude'), excluded.map((entry) => `/${entry}\n`).join(''))
      } catch (error) {
        return { reason: codeOf(error) === 'ENOSPC' ? 'no-space' : 'failed', detail: String(error) }
      }
      const added = refusalOf('add', await git('add', '--all'))
      if (added) return added
      const committed = refusalOf('commit', await git('commit', '--quiet', '--no-verify', '--message', message))
      if (committed) return committed
      const head = await git('rev-parse', '--verify', 'HEAD')
      const unread = refusalOf('rev-parse', head)
      if (unread) return unread
      const hash = 'stdout' in head ? head.stdout.trim() : ''
      return oid.test(hash) ? { hash } : { reason: 'failed', detail: 'git rev-parse: no hash' }
    }
  }
}
