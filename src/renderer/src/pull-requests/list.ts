import type { PullRequest } from '../../../shared/pull-requests'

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
  mine: (p, login) => login !== null && (p.assignees.includes(login) || p.github?.author === login),
  participating: (p, login) => login !== null && !!p.github?.labels.includes('contributor:' + login),
  review: (p) => p.stage === 'in-review' || !!p.github?.labels.includes('ready-for-feedback'),
  local: (p) => !p.github,
  blocked: (p) => p.blockers.length > 0 || !!p.github?.labels.includes('blocked')
}

export function matchesFilter(p: PullRequest, filter: Filter, login: string | null) {
  return filtersByName[filter](p, login)
}
export function nameOf(pr: PullRequest) {
  return (pr.github ? '#' + pr.github.number + ' ' : '') + pr.title
}
