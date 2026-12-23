import type { InteractionAdoptionMessages } from '../de/interaction-adoption'

const groups = {
  assumed: 'Assumptions',
  deviated: 'Deviations',
  decided: 'Decided',
  open: 'Open points'
}

export const interactionAdoption: InteractionAdoptionMessages = {
  summary: 'Summary',
  groups,
  record: {
    heading: 'Question round',
    groups,
    own: (text) => `Own answer: ${text}`,
    recommended: (label) => `Recommended: ${label}`,
    comment: (text) => `Comment: ${text}`
  },
  recommended: (label) => `Recommended: ${label}`,
  kinds: {
    spec: 'Specification',
    ticket: 'Ticket',
    adr: 'ADR',
    config: 'Configuration',
    decision_log: 'Decision log'
  },
  draft: (version) => `From version ${version}`,
  draftNew: (version) => `From version ${version} · New file`,
  review: 'Review adoption',
  loading: 'Computing change',
  diff: (path) => `Planned change to ${path}`,
  confirm: 'Adopt',
  cancel: 'Cancel',
  adopted: 'Adopted',
  unchanged: 'Already adopted',
  changed: 'File changed, preview recomputed',
  failed: {
    unauthorized: 'Target outside the project',
    unsupported: 'Target is not a text document',
    unavailable: 'File not reachable',
    conflict: 'Question changed',
    other: 'Adoption not possible'
  }
}
