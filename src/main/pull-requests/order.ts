/** Die Reihenfolge der offenen Pull Requests und der Favoriten, wie der Nutzer sie zieht. */
import type { PrReason, PrSnapshot, PullRequest } from '../../shared/pull-requests'
import { reorder, type ProjectState } from './state'

interface Ordered {
  state: ProjectState
  view: PrSnapshot
}

export function sortOpen({ state, view }: Ordered, ids: string[]): PrReason | undefined {
  const open = view.items.filter((p) => !p.merged && !p.closed)
  const order = reorder(
    open.map((p) => p.id),
    ids
  )
  if (!order) return 'invalid'
  state.order = order
}

export function sortFavorites({ state, view }: Ordered, ids: string[]): PrReason | undefined {
  const sorted = reorder(view.favoriteOrder ?? [], ids)
  if (!sorted) return 'invalid'
  state.favoriteOrder = sorted
}

export function markFavorite({ state, view }: Ordered, p: PullRequest): void {
  const order = view.favoriteOrder ?? []
  state.favoriteOrder = p.favorite ? [...order, p.id] : order.filter((id) => id !== p.id)
}
