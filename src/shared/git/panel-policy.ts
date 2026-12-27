import { MAX_MESSAGE_CHARS } from './action-args'
import type { GitAction } from './git-actions'
import { isFullHash } from './history'
import { isSafeRefName } from './ref-name'
import type { CommitReview } from './working-changes'

export function validCommit(
  action: Extract<GitAction, { kind: 'commit' | 'amend' }>,
  review: CommitReview,
  staged: boolean
) {
  if (!isSafeRefName(review.branch) || action.message?.includes('\0')) return false
  if ((action.message?.length ?? 0) > MAX_MESSAGE_CHARS) return false
  if (action.kind === 'amend') return isFullHash(review.head) && (!!action.message?.trim() || staged)
  return !!action.message.trim() && staged
}

const prefix = 'refs/heads/'
const safe = (name: string) => isSafeRefName(name) && !name.startsWith('+')
export function pushFacts(refs: string, branch: string) {
  const lines = refs.split(/\r?\n/).filter((line) => line.startsWith('*\0'))
  if (lines.length !== 1) return
  const [, local, upstream, upstreamRef, remote] = lines[0]!.split('\0')
  if (local !== prefix + branch || !remote || !safe(remote) || !safe(branch)) return
  const tracked = upstreamRef?.startsWith(prefix) ? upstreamRef.slice(prefix.length) : undefined
  return { branch, remote, upstream, tracked }
}

type Facts = NonNullable<ReturnType<typeof pushFacts>>
function choices(remote: string, targets: string[], ask: boolean) {
  const unique = [...new Set(targets)]
  if (!unique.length || !unique.every(safe)) return
  return ask || unique.length > 1 ? { remote, target: '', choices: unique } : { remote, target: unique[0]! }
}

/** Nur Abbildungen des aktiven Branches. Keine Löschaufträge, Tags oder weiteren Quellen übernehmen. */
function mapped(branch: string, spec: string) {
  const [from, to, ...extra] = spec.replace(/^\+/, '').split(':')
  if (extra.length || !from) return
  const src = from.startsWith(prefix) ? from.slice(prefix.length) : from
  const dest = to ?? (src === 'HEAD' ? branch : src)
  const target = dest.startsWith(prefix) ? dest.slice(prefix.length) : dest
  if (dest.startsWith('refs/') && !dest.startsWith(prefix)) return
  if (src === branch || src === 'HEAD') return target
  if (!src.endsWith('/*') && src !== '*') return
  const stem = src.slice(0, -1)
  if (branch.startsWith(stem) && target.endsWith('*')) return target.slice(0, -1) + branch.slice(stem.length)
}

/** Ein fremder Löschauftrag ist kein Ziel. Nur ein gleichnamiger eindeutiger
 * Upstream bleibt dann für den ausdrücklich angeforderten Einzel-Push zulässig. */
function onlyForeignDeletes(facts: Facts, specs: string[]) {
  if (facts.remote !== facts.upstream || facts.branch !== facts.tracked) return false
  return specs.every(
    (spec) =>
      spec.startsWith(':' + prefix) && spec !== ':' + prefix + facts.branch && safe(spec.slice(1 + prefix.length))
  )
}

export function pushPlan(facts: Facts, mode: string, specs: string[]) {
  const { branch, remote, tracked, upstream } = facts
  if (specs.length && !onlyForeignDeletes(facts, specs)) {
    const targets = specs.map((spec) => mapped(branch, spec)).filter((t): t is string => !!t)
    return choices(remote, targets, false)
  }
  const same = remote === upstream
  if (mode === 'current' || (mode === 'simple' && !same)) return choices(remote, [branch], false)
  if (mode === 'upstream' || mode === 'tracking') return same && tracked ? choices(remote, [tracked], false) : undefined
  if (!['simple', 'nothing', 'matching'].includes(mode)) return
  const targets = same && tracked ? [branch, tracked] : [branch]
  return choices(remote, targets, mode !== 'simple' || tracked !== branch)
}

export function publicationFailure(reason: 'missing' | 'cancelled' | 'failed' | 'lost' | 'refused' | 'interrupted') {
  return reason === 'lost' || reason === 'interrupted' ? 'uncertain' : reason
}
