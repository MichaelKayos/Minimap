import { githubOf } from '../../../shared/pr-platform'
import type { PullRequest } from '../../../shared/pull-requests'
import { active, matchesFilter, type Filter } from './list'

export const inboxFilters = ['inbox', 'requested', 'failed', 'unresolved', 'changesRequested', 'notes'] as const
type InboxFilter = (typeof inboxFilters)[number]
export type QueueFilter = Filter | InboxFilter | 'github'
export function attention(pr: PullRequest, login: string | null) {
  const reasons: (Exclude<InboxFilter, 'inbox'> | 'blocked' | 'review')[] = []
  if (!active(pr)) return reasons
  const signals = pr.platform?.signals
  if (signals?.requested) reasons.push('requested')
  else if (matchesFilter(pr, 'review', login)) reasons.push('review')
  if (signals?.ci === 'failed') reasons.push('failed')
  if (signals?.unresolved) reasons.push('unresolved')
  if (signals?.changesRequested) reasons.push('changesRequested')
  if (matchesFilter(pr, 'blocked', login)) reasons.push('blocked')
  if (pr.notes.some((note) => !note.resolved)) reasons.push('notes')
  return reasons
}
export function matchesQueue(pr: PullRequest, filter: QueueFilter, login: string | null) {
  if (filter === 'github') return !!githubOf(pr)
  if (filter === 'inbox') return !!attention(pr, login).length
  if (
    filter === 'requested' ||
    filter === 'failed' ||
    filter === 'unresolved' ||
    filter === 'changesRequested' ||
    filter === 'notes'
  )
    return attention(pr, login).includes(filter)
  return matchesFilter(pr, filter, login)
}
