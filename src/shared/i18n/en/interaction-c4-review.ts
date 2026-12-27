/** Prüfung einer Architekturansicht und Auftrag an die Session (agent-driven-interactions/52). */
import type { InteractionC4ReviewMessages } from '../de/interaction-c4-review'

export const interactionC4Review: InteractionC4ReviewMessages = {
  open: 'Review',
  loading: 'Checking …',
  count: (count: number) => (count === 1 ? '1 finding' : `${count} findings`),
  revisions: (model: string, copy: string | undefined) =>
    copy === undefined
      ? `Model ${model.slice(0, 9)} · no copy`
      : `Model ${model.slice(0, 9)} · copy ${copy.slice(0, 9)}`,
  revision: (revision: string) => `Revision ${revision.slice(0, 9)}`,
  evidenceHeading: 'Evidence',
  findingsHeading: 'Findings',
  view: 'View',
  evidence: {
    evidenced: 'Evidenced',
    assumption: 'Assumption',
    unchecked: 'Unchecked',
    missing: 'Evidence missing',
    stale: 'Evidence stale'
  },
  kinds: {
    assumption: 'No source',
    missing_evidence: 'Evidence missing',
    stale_evidence: 'Evidence stale',
    unchecked_path: 'Path unchecked',
    unused_element: 'In no view',
    hidden_relation: 'Relation never shown',
    vague_action: 'Vague action',
    large_view: 'View too large',
    relation_cycle: 'Cycle'
  },
  reach: 'Reachability per model',
  downstream: 'Reaches',
  upstream: 'Reached from',
  none: 'None',
  steps: (count: number) => (count === 1 ? '1 step' : `${count} steps`),
  note: 'Note',
  orderText: 'Request',
  prepare: 'Review request',
  previewTitle: 'Review request',
  orderView: (title: string) => `View ${title}`,
  orderVersion: (version: number, revision: string) => `Version ${version} · revision ${revision.slice(0, 9)}`,
  toSession: 'To the session of this page',
  send: 'Send request',
  cancel: 'Cancel',
  status: { sent: 'Sent', repeated: 'Already sent' },
  failed: {
    invalid_input: 'Invalid selection',
    conflict: 'Newer version',
    closed: 'Page closed',
    expired: 'Page expired',
    unauthorized: 'Not allowed',
    unsupported: 'Not available',
    unavailable: 'Not available'
  },
  failedOther: 'Not sent'
}
