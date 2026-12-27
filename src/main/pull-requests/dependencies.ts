import type { AbsolutePath } from '../../shared/brands'
import { isFullHash } from '../../shared/git/history'
import type { PullRequest, PrReason } from '../../shared/pull-requests'
import { validDependencies, type PrDependency } from '../../shared/pr-dependencies'
import type { Git } from '../ports/git'

/** Eine neue Basis ändert nur den Vergleich. Kein Rebase und kein impliziter Schreibzugriff auf die Plattform. */
async function retarget(pr: PullRequest, base: string, root: AbsolutePath, git: Git): Promise<PrReason | undefined> {
  if (pr.platform) return 'unsupported'
  if (!pr.branch || pr.branch === base) return 'invalid'
  const tip = await git.workflow.tip(root, base)
  if (!('value' in tip) || !isFullHash(tip.value.trim())) return 'missing'
  pr.base = base
}
export async function changeDependencies(
  pr: PullRequest,
  items: PullRequest[],
  request: PrDependency,
  root: AbsolutePath,
  git: Git
): Promise<PrReason | undefined> {
  if (pr.closed || pr.merged) return 'blocked'
  if (!pr.local) return 'unsupported'
  if (!validDependencies(pr, items, request)) return 'invalid'
  if (request.op === 'retarget') {
    const reason = await retarget(pr, request.base, root, git)
    if (reason) return reason
  } else pr.blockers = [...new Set(request.refs)]
  pr.approval = null
}
