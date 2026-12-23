import type { WorktreeView } from '../../shared/git/worktrees'
import type { Session } from '../../shared/session'
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import { isLiveSession } from '../../shared/workflow/board'
import type { GitCli } from '../ports/git-cli'
import { advance, dirty } from './autopilot-sync'

/** Nur eigene, ruhende Worktrees auf demselben Branch wie beim Lesen der Liste (Q100). */
export async function advanceOwned(
  git: GitCli,
  remote: string,
  trees: readonly WorktreeView[],
  sessions: readonly Session[] | undefined,
  platform: PathPlatform,
  active: () => boolean = () => true,
  advanced?: () => void
) {
  const issues = new Map<string, 'dirty' | 'diverged'>()
  if (!sessions) return issues
  for (const tree of trees) {
    if (!active()) break
    if (!available(tree, sessions, platform)) continue
    const reason = await advanceTree(git, remote, tree, active, advanced)
    if (reason) issues.set(tree.path, reason)
  }
  return issues
}

function available(tree: WorktreeView, sessions: readonly Session[], platform: PathPlatform) {
  if (tree.lockedByOther || tree.state?.kind === 'missing') return false
  return !sessions.some((s) => s.worktree && sameFolder(s.worktree, tree.path, platform) && isLiveSession(s))
}
async function advanceTree(
  git: GitCli,
  remote: string,
  { path, branch, automaticBranch }: WorktreeView,
  active: () => boolean,
  advanced?: () => void
) {
  if (!branch || automaticBranch !== branch || !(await stillOn(git, path, branch))) return
  const tip = await git.remoteTip(path, remote, branch)
  if ('reason' in tip || tip.exitCode !== 0) return (await dirty(git, path)) ? 'dirty' : undefined
  const before = await git.head(path)
  const reason = await advance(git, path, tip.stdout.trim(), active)
  if (!reason && advanced) await reportAdvance(git, path, before, advanced)
  return reason
}

async function reportAdvance(
  git: GitCli,
  path: string,
  before: Awaited<ReturnType<GitCli['head']>>,
  advanced: () => void
) {
  const after = await git.head(path)
  if ('stdout' in before && 'stdout' in after && before.stdout !== after.stdout) advanced()
}

async function stillOn(git: GitCli, path: string, branch: string) {
  const checked = await git.currentBranch(path)
  return !('reason' in checked) && checked.exitCode === 0 && checked.stdout.trim() === branch
}
