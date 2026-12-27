import { prReference } from '../../../shared/pr-platform'
import { isBlocked, isInReview, isMine } from '../../../shared/pull-request-view'
import type { PrInspection, PullRequest } from '../../../shared/pull-requests'

export function shift(ids: readonly string[], id: string, to: number): string[] | undefined {
  const from = ids.indexOf(id)
  if (from < 0 || from === to || to < 0 || to >= ids.length) return undefined
  const result = [...ids]
  result.splice(from, 1)
  result.splice(to, 0, id)
  return result
}

type Rankable = Pick<PullRequest, 'id' | 'closed' | 'merged' | 'stage'>
export const active = (p: Rankable) => !p.closed && !p.merged
export function priorityGroup(rows: readonly Rankable[], item: Rankable, board: boolean) {
  return rows.filter((p) => active(p) && (!board || item.stage === p.stage)).map((p) => p.id)
}

type Branch = Pick<PullRequest, 'id' | 'base' | 'branch'>
export function dependencies<T extends Branch>(items: readonly T[], item: T) {
  const children = item.branch ? items.filter((p) => p.base === item.branch && p.id !== item.id) : []
  const seen = new Set<string>()
  let current: T | undefined = item
  let parent: T | undefined
  while (current?.base) {
    const base: string = current.base
    const candidates = items.filter((p) => p.branch === base)
    if (seen.has(base) || candidates.length > 1) return { parent: undefined, children, ambiguous: true }
    seen.add(base)
    current = candidates[0]
    parent ??= current
  }
  return { parent, children, ambiguous: false }
}

export const filters = ['all', 'mine', 'participating', 'review', 'favorites', 'blocked', 'local'] as const
export type Filter = (typeof filters)[number]
type FilterRule = (p: PullRequest, login: string | null) => boolean
const filtersByName: Record<Filter, FilterRule> = {
  all: () => true,
  favorites: (p) => p.favorite,
  mine: isMine,
  participating: (p, login) => login !== null && !!p.platform?.labels.includes('contributor:' + login),
  review: isInReview,
  local: (p) => !p.platform,
  blocked: isBlocked
}

/** Das GitHub-Kontrollzentrum zeigt und zählt keine PRs einer anderen Plattform; unveröffentlichte gehören dazu. */
export const forGithub = (p: PullRequest): boolean => !p.platform || p.platform.kind === 'github'

export function matchesFilter(p: PullRequest, filter: Filter, login: string | null) {
  return filtersByName[filter](p, login)
}
export function nameOf(pr: Pick<PullRequest, 'title' | 'platform'>) {
  return (pr.platform ? prReference(pr.platform) + ' ' : '') + pr.title
}
/** Einheitliche Zustandswörter auf der PR-Seite und in beiden Kontrollzentren. */
export function prState(pr: PullRequest) {
  if (pr.merged) return 'merged'
  if (pr.closed) return 'closed'
  if (!pr.platform) return 'unpublished'
  return pr.platform.draft ? 'draft' : 'open'
}

export function matchesRequest(pr: PullRequest, query: string, context = '') {
  const text = [nameOf(pr), ...pr.assignees, context, pr.branch, pr.platform?.repository, pr.platform?.author].join(' ')
  return text.toLowerCase().includes(query.trim().toLowerCase())
}

/** Das Ergebnis der Checks als Wort im Katalog; `undefined`, wenn nur der lokale Vergleich da ist. */
export function checksResult({ checks, checksPassed, onlyLocal, remoteProblem }: PrInspection) {
  if (onlyLocal || remoteProblem) return undefined
  if (checksPassed === undefined) return 'ciUnknown'
  if (checksPassed) return 'ciReady'
  return checks.length > 0 ? 'ciOpen' : 'ciNone'
}
