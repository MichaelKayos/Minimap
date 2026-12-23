import type { agentMessages as German } from '../de/agent-messages'

export const agentMessages: typeof German = {
  permissionQuestion: 'Approval needed. Allow the required access in Claude Code and try again.',
  handoffHeadings: {
    goal: 'Goal',
    source: 'Source',
    decisions: 'Decisions',
    context: 'Context and decisions',
    artifacts: 'Changed artifacts',
    questions: 'Open questions',
    nextStep: 'Next step'
  },
  jobOutcome: {
    resolve: 'End confirmed',
    complete: 'Completed',
    decline: 'Declined',
    block: 'Blocked',
    ask: 'Follow-up question',
    reassign: 'Reassigned'
  }
}
