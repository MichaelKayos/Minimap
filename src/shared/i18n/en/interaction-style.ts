import type { InteractionStyleMessages } from '../de/interaction-style'

export const interactionStyle: InteractionStyleMessages = {
  directions: 'Base direction',
  direction: 'Direction',
  properties: { layout: 'Layout', palette: 'Palette', typeface: 'Typeface', density: 'Spacing' },
  values: {
    layout: { dashboard: 'Dashboard', editorial: 'Editorial', ledger: 'Ledger' },
    palette: { ink: 'Ink', paper: 'Paper', mint: 'Mint' },
    typeface: { sans: 'Sans serif', serif: 'Serif', mono: 'Monospace' },
    density: { normal: 'Normal', airy: 'Airy', compact: 'Compact' }
  },
  lock: 'Lock',
  unlock: 'Unlock',
  lockName: (name) => `Lock ${name}`,
  locked: 'Locked',
  free: 'Free',
  lockedValue: (value) => `${value} (locked)`,
  variant: 'Another variant',
  allLocked: 'All properties locked',
  reset: 'Reset',
  pin: 'Keep this state',
  unpin: 'End comparison',
  preview: (label) => `Preview · ${label}`,
  draft: (label) => `Draft · ${label}`,
  pinned: (label) => `Kept · ${label}`,
  same: 'No differences',
  differs: (names) => `Different: ${names.join(', ')}`,
  target: 'Refers to',
  targets: { page: 'Page', heading: 'Heading', chart: 'Chart', figures: 'Figures' },
  comment: 'Comment',
  commentOn: (target) => `Comment on ${target}`,
  sample: {
    brand: 'Atlas',
    period: 'Product team · Week 50',
    total: 'Feedback items',
    rows: { import: 'Import', date: 'Date', keyboard: 'Keyboard', export: 'Export' }
  }
}
