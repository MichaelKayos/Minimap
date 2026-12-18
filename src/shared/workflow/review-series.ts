import type { Feature, Ticket } from './model'
export type SeriesScope = 'all' | 'again' | 'attention' | 'ready'
export interface SeriesFacts {
  ready?: boolean | undefined
  again?: boolean | undefined
}
interface Filter {
  scope: SeriesScope
  query: string
  epic: string
  feature: string
}
function matches(scope: SeriesScope, facts?: SeriesFacts) {
  switch (scope) {
    case 'all':
      return true
    case 'again':
      return facts?.again === true
    case 'ready':
      return facts?.ready === true
    case 'attention':
      return facts?.ready === false
  }
}
export function seriesSelection(
  tickets: readonly Ticket[],
  features: readonly Feature[],
  facts: ReadonlyMap<string, SeriesFacts>,
  filter: Filter
) {
  const byId = new Map(features.map((f) => [f.id, f]))
  const query = filter.query.trim().toLowerCase()
  return tickets.filter((ticket) => {
    const feature = byId.get(ticket.feature)
    if (filter.epic && filter.epic !== feature?.epic) return false
    if (filter.feature && filter.feature !== ticket.feature) return false
    const text = [ticket.feature, feature?.title, ticket.title, '#' + ticket.number].join(' ')
    return text.toLowerCase().includes(query) && matches(filter.scope, facts.get(ticket.path))
  })
}
