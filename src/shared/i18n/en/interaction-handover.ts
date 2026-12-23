import type { InteractionHandoverMessages } from '../de/interaction-handover'

/** Übergabe einer Entscheidung an einen Agenten der Inbox (agent-driven-interactions/21, Q29). */
export const interactionHandover: InteractionHandoverMessages = {
  open: 'Hand over …',
  title: 'Hand over decision',
  recipient: 'Recipient',
  recipientName: (name: string, agent: string) => `${name} (${agent})`,
  noRecipients: 'No agent reachable',
  loading: 'Loading …',
  target: 'Target',
  versionHeading: 'Version',
  version: (version: number) => `Version ${version}`,
  rights: 'Rights',
  right: { read: 'Read state', receive: 'Receive answers', revise: 'New version', close: 'Close' },
  released: 'Ending grants',
  grant: { files: 'File copies', network: 'Network', live: 'Live sharing' },
  outstanding: 'Pending deliveries',
  outstandingItem: (sequence: number) => `Event ${sequence}`,
  none: 'None',
  carry: 'Pass on pending deliveries',
  confirm: 'Hand over',
  cancel: 'Cancel',
  done: (name: string) => `Handed over to ${name}`,
  noticeFailed: 'Handed over, message not delivered',
  failed: {
    unavailable: 'Inbox unavailable',
    conflict: 'State changed',
    closed: 'Decision settled',
    other: 'Not handed over'
  },
  notice: {
    title: (name: string) => `Decision handed over: ${name}`,
    goal: (name: string) => `Continue the decision “${name}”.`,
    source: (id: string, version: number) => `Interaction ${id}, version ${version}`,
    decisions: (from: string) => `Handed over by ${from}. New answers go to you only.`,
    artifacts: 'None',
    questions: (carried: number) => (carried === 0 ? 'None' : `${carried} pending deliveries passed on`),
    nextStep: (id: string) => `Call wait_for_response with interactionId ${id}.`
  }
}
