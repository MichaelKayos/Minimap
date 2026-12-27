import type { Messages } from '../de'

/** Transmitted versions in the context popover (M15, ticket 65; D07, D14, D40). */
export const contextTransmitted: Messages['contextTransmitted'] = {
  title: 'Work contexts',
  groups: { draft: 'Draft', base: 'Base context', loaded: 'Loaded' },
  stages: { draft: 'Not sent yet', sent: 'Transmitted', unclear: 'Transmission uncertain' },
  sections: (count: number) => (count === 1 ? '1 section' : `${count} sections`),
  newer: (revision: number) => `Newer version V${revision}`,
  revoked: 'Access revoked',
  withdrawn: 'Access withdrawn',
  untitled: 'Work context',
  estimated: (tokens: string) => `approx. ${tokens} tokens · Estimated`,
  unknown: 'Size unknown',
  values: { transmitted: 'Transmitted', occupied: 'Occupied', billed: 'Billed', unknown: 'Unknown' }
}
