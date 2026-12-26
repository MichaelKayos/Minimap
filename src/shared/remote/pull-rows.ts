/** Ein Pull Request fürs Handy (remote-control/12): Alter statt Zeitpunkt, und welche Session in seinem Worktree arbeitet. */
import { cwdMatches, sameFolder, type PathPlatform } from '../path-containment'
import type { BranchGlance, PrGlance, PrView } from '../pull-request-view'
import type { Session } from '../session'
import type { RemoteBranch, RemotePull, RemotePullView } from './pulls'

const ago = (at: number, now: number): number => Math.max(0, now - at)

export function pullRow(id: string, project: string, { updatedAt, ...glance }: PrGlance, now: number): RemotePull {
  return { ...glance, id, project, ...(updatedAt !== undefined && { quietMs: ago(updatedAt, now) }) }
}

export function branchRow(project: string, { updatedAt, ...branch }: BranchGlance, now: number): RemoteBranch {
  return { ...branch, project, quietMs: ago(updatedAt, now) }
}

export function pullDetails(row: RemotePull, { comments, ...rest }: PrView, now: number): RemotePullView {
  const items = comments?.items.map(({ at, ...comment }) => ({
    ...comment,
    ...(at !== undefined && { agoMs: ago(at, now) })
  }))
  return { row, view: { ...rest, ...(comments && items && { comments: { items, total: comments.total } }) } }
}

/** Ob die Session im Worktree `tree` arbeitet. Worktrees liegen oft im Hauptordner: Es zählt der innerste, der sie enthält. */
export function worksIn(
  { cwd, worktree }: Pick<Session, 'cwd' | 'worktree'>,
  tree: string,
  folders: readonly { path: string }[],
  platform: PathPlatform
): boolean {
  if (worktree !== undefined) return sameFolder(worktree, tree, platform)
  const around = folders.filter(({ path }) => cwdMatches(path, cwd, platform))
  const [inner] = around.sort((a, b) => b.path.length - a.path.length)
  return !!inner && sameFolder(inner.path, tree, platform)
}
