import type { InteractionCompareMessages } from '../de/interaction-compare'

export const interactionCompare: InteractionCompareMessages = {
  shown: 'View',
  both: 'Both',
  diff: 'Differences',
  rows: 'Stacked',
  ratio: 'Split',
  ratioValue: (first, second) => `${first} : ${second}`,
  sync: 'Scroll together',
  fullscreen: 'Full screen',
  onlyIn: (label) => `Only in ${label}`,
  counts: (removed, added) => (removed + added === 0 ? 'No differences' : `${removed} removed, ${added} added`)
}
