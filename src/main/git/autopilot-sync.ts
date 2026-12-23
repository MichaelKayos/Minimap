import type { RemoteClaim } from '../../shared/autopilot/queue'
import { parseCheckoutStatus } from '../../shared/git/checkout-status'
import type { GitCli, GitRun } from '../ports/git-cli'

import type { SyncState } from '../ports/git-autopilot'
import { parseWorktreeList } from '../../shared/git/worktree-output'
function output(run: GitRun) {
  return 'reason' in run || run.exitCode !== 0 ? undefined : run.stdout
}

/** Nur der ausgecheckte Branch zählt. Ein lokaler Upstream (.) braucht kein Netz. */
function tracked(refs: string) {
  return refs.split('\n').find((row) => row.startsWith('*\0'))
}

/** Der Ordner bleibt bei lokalen Änderungen unberührt, auch bei unversionierten Dateien. */
export async function advance(git: GitCli, root: string, commit?: string, active: () => boolean = () => true) {
  if (await dirty(git, root)) return 'dirty'
  if (!active()) return undefined
  if (output(await git.fastForward(root, commit)) === undefined) return 'diverged'
  return undefined
}

type ReadClaims = (git: GitCli, root: string, remote: string, base: string) => Promise<RemoteClaim[] | undefined>
export async function synchronize(
  git: GitCli,
  root: string,
  readClaims: ReadClaims,
  active: () => boolean = () => true
): Promise<SyncState> {
  const refs = output(await git.upstream(root))
  if (refs === undefined) return { problem: 'offline' }
  const branch = tracked(refs)
  const remote = branch?.split('\0')[2]
  if (!remote || remote === '.') return {}
  if (output(await git.fetch(root, remote)) === undefined) return { problem: 'offline' }
  // Ein Branchwechsel während des Holens entwertet den Stand.
  if (tracked(output(await git.upstream(root)) ?? '') !== branch) return { problem: 'offline' }
  const before = output(await git.head(root))
  const problem = await advance(git, root, undefined, active)
  const after = problem ? undefined : output(await git.head(root))
  const claims = await readClaims(git, root, remote, branch?.split('\0')[1]?.slice('refs/heads/'.length) ?? '')
  return claims
    ? { remote, problem, claims, advanced: !!before && !!after && before !== after }
    : { problem: 'offline' }
}

export async function dirty(git: GitCli, root: string) {
  const status = parseCheckoutStatus(output(await git.status(root, 'removal')) ?? '')
  return !status || !!status.changes || !!status.conflicts
}
export async function reachable(git: GitCli, root: string) {
  const refs = await git.upstream(root)
  if ('reason' in refs || refs.exitCode !== 0) return false
  const row = refs.stdout.split(/\r?\n/).find((line) => line.startsWith('*\0'))
  const [, , remote, ref] = row?.split('\0') ?? []
  if (!remote || remote === '.') return true
  if (!ref) return false
  const test = await git.checkUpstream(root, remote, ref)
  return !('reason' in test) && test.exitCode === 0
}

export async function mainFolder(git: GitCli, root: string) {
  const listing = await git.listWorktrees(root)
  if ('reason' in listing || listing.exitCode !== 0) return
  const main = parseWorktreeList(listing.stdout)?.[0]
  if (main && !main.bare) return main.path
}
