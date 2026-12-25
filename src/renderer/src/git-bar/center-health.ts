import type { BranchesInfo } from '../../../shared/git/branches'
import type { WorktreeView } from '../../../shared/git/worktrees'
import type { WorkingState } from '../../../shared/git/working-changes'
import type { Fact } from '../../../shared/work-contexts/events'
import type { PullRequest, PrSnapshot } from '../../../shared/pull-requests'
import { attention } from '../pull-requests/attention'
import { active } from '../pull-requests/list'
import { isFullHash } from '../../../shared/git/history'

export function repositoryHealth(
  working: WorkingState,
  branches: BranchesInfo | undefined,
  trees: readonly WorktreeView[],
  snapshot?: PrSnapshot
) {
  const local = branches?.local ?? []
  const prs = snapshot?.items.filter(active) ?? []
  const conflicts = working.changes.filter((file) => file.change === 'conflict')
  const divergent = local.filter((b) => b.upstream && b.ahead > 0 && b.behind > 0)
  const ahead = local.filter((b) => b.upstream && b.ahead > 0 && !b.behind)
  const noTracking = local.filter((b) => !b.upstream)
  const dirty = trees.filter((t) => t.state?.kind === 'dirty')
  const missing = trees.filter((t) => t.state?.kind === 'missing')
  const reviews = prs.filter((pr) => attention(pr, snapshot?.login ?? null).length)
  const failed = prs.filter((pr) => pr.platform?.signals?.ci === 'failed')
  const unknown = prs.filter((pr) => pr.platform && (!pr.platform.signals || pr.platform.signals.ci === 'unknown'))
  return { conflicts, divergent, ahead, noTracking, dirty, missing, reviews, failed, unknown }
}

/** Nur der von Minimap erfasste vollständige Hash belegt die Session. Kontextbezüge bleiben getrennt. */
export function provenance(
  hash: string,
  facts: readonly Fact[],
  requests: readonly PullRequest[],
  trees: readonly WorktreeView[]
) {
  const direct = facts.filter(
    (fact) =>
      fact.kind === 'commit' &&
      fact.source === 'minimap' &&
      fact.state !== 'discarded' &&
      fact.session &&
      isFullHash(fact.subject) &&
      fact.subject === hash
  )
  const sessions = [...new Set(direct.flatMap((fact) => (fact.session ? [fact.session] : [])))]
  const contexts = new Set(direct.map((fact) => fact.contextId))
  const linked = requests.filter(
    (pr) => (!!hash && pr.platform?.head === hash) || (!!pr.contextId && contexts.has(pr.contextId))
  )
  const related = [...new Set(linked.flatMap((pr) => pr.sessions ?? []))].filter((id) => !sessions.includes(id))
  return {
    sessions,
    related,
    linked,
    contexts: [...contexts],
    trees: trees.filter((tree) => !!hash && tree.head === hash)
  }
}
/** Dateibeobachtungen sind Hinweise zur Datei, keine Zuschreibung eines Commits. */
export function fileSessions(path: string | undefined, facts: readonly Fact[]) {
  if (!path) return []
  const matches = facts.filter(
    (fact) => fact.kind === 'files' && fact.state !== 'discarded' && fact.subject.replaceAll('\\', '/') === path
  )
  return [...new Set(matches.flatMap((fact) => (fact.session ? [fact.session] : [])))]
}
