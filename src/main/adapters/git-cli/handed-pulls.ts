/**
 * Die Git-Seite übergebener Pull Requests (remote-control/24): Der lokale Branch des Worktrees heißt anders als der auf
 * GitHub, damit ein Rechner ihn auch dann bearbeiten kann, wenn ein anderer Worktree den Branch schon ausgecheckt hat.
 */
import type { AbsolutePath } from '../../../shared/brands'
import { isSafeRefName } from '../../../shared/git/ref-name'
import type { GitHubClient } from '../../ports/github-client'
import type { HandedPulls } from '../../ports/handed-pulls'
import type { HostPlatform } from '../../ports/host-platform'
import { remote } from './pr-local'
import { git } from './publish-access'
import { oid } from './publish-status'

export function handedPullsOf(
  platform: Pick<HostPlatform, 'runGit'>,
  github: Pick<GitHubClient, 'handed' | 'repositoryOf'>
): HandedPulls | undefined {
  const { handed } = github
  if (!handed) return undefined
  const run = git(platform)
  const repositoryOf = async (root: AbsolutePath) => (await remote(run, root, [github]))?.repository
  const refOf = (branch: string) => `refs/remotes/origin/${branch}`

  async function fetch(cwd: AbsolutePath, branch: string): Promise<string | undefined> {
    if (!isSafeRefName(branch)) return undefined
    const flags = ['--no-tags', '--no-recurse-submodules', '--quiet']
    if ((await run(cwd, ['fetch', ...flags, 'origin', `+refs/heads/${branch}:${refOf(branch)}`])) === undefined)
      return undefined
    return commitOf(cwd, refOf(branch))
  }
  async function commitOf(cwd: AbsolutePath, ref: string): Promise<string | undefined> {
    const head = (await run(cwd, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]))?.trim()
    return head && oid.test(head) ? head : undefined
  }

  return {
    async waiting(root) {
      const repository = await repositoryOf(root)
      return repository ? handed.waiting(repository) : undefined
    },
    async claim(root, ...rest) {
      const repository = await repositoryOf(root)
      return repository ? handed.claim(repository, ...rest) : undefined
    },
    async state(root, ...rest) {
      const repository = await repositoryOf(root)
      return repository ? handed.state(repository, ...rest) : undefined
    },
    async show(root, ...rest) {
      const repository = await repositoryOf(root)
      return !!repository && handed.show(repository, ...rest)
    },
    async release(root, ...rest) {
      const repository = await repositoryOf(root)
      return !!repository && handed.release(repository, ...rest)
    },
    fetch,
    async start(root, branch) {
      if (!isSafeRefName(branch)) return undefined
      const own = `refs/heads/${branch}`
      const [there, before] = [await fetch(root, branch), await commitOf(root, own)]
      if (!before) return there === undefined ? undefined : { head: there }
      // Ohne Antwort vom Server zählt, was hier liegt; ob ihm etwas fehlt, weiß dann niemand.
      if (there === undefined) return { head: before, existing: true, apart: true }
      // Nur vorwärts, und nur, wenn ihn inzwischen niemand bewegte.
      if ((await run(root, ['merge-base', '--is-ancestor', before, there])) !== undefined)
        await run(root, ['update-ref', own, there, before])
      const head = (await commitOf(root, own)) ?? before
      const whole = (await run(root, ['merge-base', '--is-ancestor', there, head])) !== undefined
      return { head, existing: true, ...(!whole && { apart: true as const }) }
    },
    async pushed(worktree, branch) {
      if (!(await fetch(worktree, branch))) return undefined
      const open = await run(worktree, ['status', '--porcelain=v1', '--untracked-files=no', '-z'])
      if (open === undefined) return undefined
      if (open) return false
      const missing = await run(worktree, ['rev-list', '--count', `${refOf(branch)}..HEAD`])
      return missing === undefined ? undefined : missing.trim() === '0'
    },
    async advance(worktree, branch) {
      if (!(await fetch(worktree, branch))) return undefined
      return (await run(worktree, ['merge', '--ff-only', '--quiet', refOf(branch)])) !== undefined
    }
  }
}
