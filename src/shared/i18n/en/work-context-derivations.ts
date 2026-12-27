import type { Messages } from '../de'

/** Derived documents of a work context (M15, ticket 64; D36, D37): overview, summary, redacted. */
export const workContextDerivations: Messages['workContextDerivations'] = {
  tab: 'Derived',
  heading: 'Derived documents',
  create: 'Create overview',
  nothing: 'No derived documents',
  kinds: { overview: 'Local overview', summary: 'Summary', redacted: 'Redacted' },
  states: {
    current: 'Current',
    stale: 'Outdated',
    locked: 'Locked',
    unclear: 'Unclear origin',
    released: 'Released',
    unconfirmed: 'Locked until checked'
  },
  causes: {
    private: 'Source private',
    revoked: 'Access revoked',
    'not-exported': 'Not for export',
    'source-missing': 'Source deleted',
    other: 'No access'
  },
  creators: { minimap: 'Minimap', user: 'User', agent: (agent: string) => agent },
  purposes: { read: 'Read', export: 'Export' },
  source: (revision: number, sections: number) =>
    `V${revision} · ${sections === 1 ? '1 section' : `${sections} sections`}`,
  recreate: 'Recreate',
  redact: 'Redact',
  saveRedacted: 'Save redacted',
  release: 'Release',
  confirmOrigin: 'Confirm origin',
  discard: 'Discard',
  cancel: 'Cancel',
  text: 'Text',
  more: (count: number) => `… ${count} more`
}
