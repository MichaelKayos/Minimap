import type { interactionAccess as German } from '../de/interaction-access'

export const interactionAccess: typeof German = {
  globalDefault: 'On for all folders',
  skill: 'Skill minimap-interactions for agents',
  choice: {
    default: (on: boolean) => `As for all folders (${on ? 'on' : 'off'})`,
    on: 'On',
    off: 'Off'
  },
  state: {
    active: 'Active',
    inactive: 'Inactive',
    unsupported: 'Not supported',
    unsaved: 'Not saved'
  },
  files: {
    heading: 'Files',
    /** Die Art eines Projektinhalts (Ticket 19). */
    kind: {
      document: 'Document',
      ticket: 'Ticket',
      csv: 'CSV',
      json: 'JSON',
      diff: 'Diff',
      image: 'Image',
      research: 'Research',
      answer: 'Agent answer'
    },
    decision: { ask: 'Undecided', deny: 'Denied', once: 'Allowed once', interaction: 'Allowed until revoked' },
    target: { outside: 'Outside the folder', missing: 'Missing', 'too-large': 'Too large' },
    choice: { deny: 'Deny', once: 'Once', interaction: 'Until revoked', revoke: 'Revoke' },
    item: (path: string, purpose: string) => `${path}: ${purpose}`
  },
  network: {
    heading: 'Network requests',
    data: 'Data',
    outcome: {
      received: 'Fetched',
      kept: 'Last state',
      'blocked-target': 'Target blocked',
      'blocked-redirect': 'Redirect blocked',
      offline: 'Offline',
      timeout: 'Timed out',
      'too-large': 'Too large',
      'unsupported-format': 'Unsupported format',
      failed: 'Failed'
    },
    item: (method: string, url: string, purpose: string) => `${method} ${url}: ${purpose}`
  }
}
