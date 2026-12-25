/** Wo ein Pull Request auf dem Rechner liegt und welche Sessions zu ihm gehören (remote-control/13). */
import type { AbsolutePath } from '../../shared/brands'
import type { PrReason, PrResult, PullRequest } from '../../shared/pull-requests'
import type { Catalog } from './files'
import type { createPullRequests } from './index'

type Service = Pick<ReturnType<typeof createPullRequests>, 'list' | 'change'>

/** `worktree` stammt aus `git worktree list` zum Branch des Datensatzes, nie aus dem Datensatz selbst. */
export function placeOf(
  items: readonly PullRequest[],
  { conflicts }: Pick<Catalog, 'conflicts'>,
  id: string
): PrResult<{ worktree: string | null; sessions: string[] }> {
  const pr = items.find((item) => item.id === id)
  if (!pr || pr.closed || pr.merged) return { reason: 'missing' }
  if (conflicts.has(id)) return { reason: 'conflict' }
  return { value: { worktree: pr.worktree, sessions: pr.sessions ?? [] } }
}

/** Verknüpft die Session, wenn der Pull Request noch `same` ist; sonst der Grund. */
export async function linkSession(
  prs: Service,
  root: AbsolutePath,
  { id, session }: { id: string; session: string },
  same: (pr: PullRequest) => boolean = () => true
): Promise<PrReason | undefined> {
  const latest = await prs.list(root)
  if ('reason' in latest) return latest.reason
  const pr = latest.value.items.find((item) => item.id === id)
  if (!pr || !same(pr)) return 'missing'
  if (pr.sessions?.includes(session)) return undefined
  const linked = await prs.change(root, latest.value.revision, { kind: 'link-session', id, session })
  if ('reason' in linked) return linked.reason
  return linked.value.items.find((item) => item.id === id)?.sessions?.includes(session) ? undefined : 'unavailable'
}
