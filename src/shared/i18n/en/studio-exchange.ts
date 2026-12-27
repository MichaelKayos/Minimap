import type { studioExchange as German } from '../de/studio-exchange'

export const studioExchange: typeof German = {
  toStudio: 'Open in Studio',
  chooseVersion: 'Version for the Studio',
  version: (version: number, current: boolean) => (current ? `Version ${version} (shown)` : `Version ${version}`),
  open: 'Open',
  cancel: 'Cancel',
  close: 'Close',
  loading: 'Loading versions',
  untitled: 'Untitled',
  offerHeading: (name: string) => `Put “${name}” up for decision`,
  recipient: 'Recipient',
  noSession: 'No session assigned',
  send: 'Put up for decision',
  offered: 'Put up for decision',
  question: 'Adopt this state?',
  adopt: 'Adopt',
  discard: 'Discard',
  failed: {
    unsupported: 'Not supported',
    missing: 'State missing',
    unauthorized: 'Session not connected',
    gone: 'No longer there',
    'too-large': 'Too large',
    check_failed: 'Check blocked',
    'no-environment': 'No folder open',
    failed: 'Failed'
  }
}
