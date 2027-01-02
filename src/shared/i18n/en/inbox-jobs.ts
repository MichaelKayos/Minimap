import type { inboxJobs as German } from '../de/inbox-jobs'
import { agentMessages } from './agent-messages'
export const inboxJobs: typeof German = {
  exportMetrics: 'Export snapshot',
  exportHint: 'Save metrics for all deliveries in this environment for the Inspector. Filters only apply to the table.',
  noJournal: 'Delivery journal unavailable',
  search: 'Search jobs',
  continuation: 'Continuation',
  conditions: { all: 'All results', first: 'First result', none: 'No continuation' },
  result: 'Result',
  waiting: 'Waiting for results',
  title: 'Assignment',
  origin: 'Go to source',
  next: 'Go to reassignment',
  target: 'Assign to',
  note: 'Reason or result',
  apply: 'Apply',
  close: 'Close',
  retry: 'Retry publication',
  resolve: 'Mark as failed',
  confirmEnd: 'I verified that execution has ended',
  confirm: 'Reassign and notify the previous recipient',
  again: 'Assign again',
  missing: 'No other recipients',
  pending: 'Publication pending',
  action: { complete: 'Complete', decline: 'Decline', block: 'Block', ask: 'Ask a question', reassign: 'Reassign' },
  outcome: agentMessages.jobOutcome,
  state: {
    queued: 'Waiting',
    claimed: 'Claimed',
    running: 'In progress',
    completed: 'Completed',
    failed: 'Failed',
    uncertain: 'Uncertain',
    declined: 'Declined',
    blocked: 'Blocked',
    question: 'Follow-up question',
    reassigned: 'Reassigned'
  },
  error: {
    busy: 'Already claimed',
    conflict: 'Assignment changed',
    unavailable: 'Assignment unavailable',
    unauthorized: 'Not authorized',
    missing: 'Assignment not found',
    uncertain: 'Outcome uncertain',
    invalid_input: 'Invalid input'
  }
}
