import type { Messages } from '../de'

/** Native compaction (M15, ticket 71; D41, ADR 0031): request, block and log. */
export const nativeCompaction: Messages['nativeCompaction'] = {
  action: 'Compact',
  log: 'Compactions',
  unsupported: 'Native compaction unavailable',
  blocked: (reason: string) => `Compaction blocked · ${reason}`,
  blocks: {
    observer: 'Observer access',
    ended: 'Session ended',
    decision: 'Open decision',
    running: 'Work in progress',
    pending: 'Compaction requested',
    unclear: 'Outcome unclear'
  },
  triggers: { provider: 'Provider', requested: 'Request' },
  states: {
    requested: 'Requested',
    completed: 'Completed',
    interrupted: 'Interrupted',
    failed: 'Failed',
    uncertain: 'Outcome unclear',
    refused: 'Refused'
  },
  unknown: 'Unknown',
  estimated: 'Estimated',
  noRetry: 'No automatic retry',
  again: 'Request again',
  markDone: 'Mark as done',
  failed: 'Compaction not requested',
  notices: { completed: 'Compacted', interrupted: 'Compaction interrupted', failed: 'Compaction failed' }
}
