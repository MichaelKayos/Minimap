import type { SessionFiltersMessages } from '../de/session-filters'

export const sessionFilters: SessionFiltersMessages = {
  filters: 'Filter',
  filtered: 'Filter active',
  button: (active: boolean) => (active ? 'Filter, filter active' : 'Filter'),
  activeLine: (values: readonly string[]) => `Filter active: ${values.join(', ')}`,
  provider: 'Provider',
  account: 'Account',
  accountNumber: (number: number) => `Account ${number}`,
  accountUnknown: 'Account unknown',
  kind: 'Type',
  state: 'Status',
  all: 'All',
  group: 'Group by',
  original: 'Default',
  display: 'View',
  grouped: 'Grouped',
  flat: 'Ungrouped',
  clear: 'Clear filters',
  noMatches: 'No session matches the filters.'
}
