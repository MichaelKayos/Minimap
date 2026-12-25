import type { agentMessages as German } from '../de/agent-messages'
import { shownView } from '../shown-view'
import { callRefusals } from './call-refusals'
import { sessionDialogs } from './sessionDialogs'
import { sidebar } from './sidebar'

const offer = 'Sign in to Claude Code for answers: Settings › Providers › Accounts.'

const shownWords = {
  page: sidebar.pageContext,
  heading: 'You are looking at:',
  titles: {
    archive: sessionDialogs.lists.archive,
    ended: sessionDialogs.lists.ended,
    settings: sidebar.ribbon.settings,
    imports: sidebar.ribbon.imports,
    projectMap: sidebar.ribbon.areas.projectMap,
    workContext: sidebar.ribbon.areas.workContexts,
    costs: 'Costs',
    starting: sidebar.newSession,
    gitRemoteBranches: 'Remote branches',
    decisions: 'Decisions',
    gitControlCenter: 'Git Control Center',
    githubControlCenter: 'GitHub Control Center',
    harnessDetails: 'Harness details',
    inbox: 'Inbox',
    monitor: 'System monitor',
    pullRequests: 'Pull requests',
    studio: 'Studio',
    whiteboards: 'Whiteboards',
    azureDevOps: 'Azure DevOps'
  }
}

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
  },
  shipped: {
    replies: {
      viewAndOffer: (view: string) => `${shownView(view, shownWords)}\n\n${offer}`,
      offer,
      thoughtFailed: (reason: string) => `No result: ${reason}.`
    },
    closing: (count: number) =>
      count === 1 ? '1 thought of an agent will end.' : `${count} thoughts of agents will end.`,
    faults: {
      ...callRefusals,
      'signed-out': 'Signed out',
      offline: 'Offline',
      'rate-limited': 'Limit reached',
      'session-not-found': 'Session not found',
      'session-busy': 'Session in use',
      'permission-required': 'Permission needed',
      'invalid-result': 'Invalid result',
      'invalid-input': 'Internal error',
      'model-missing': 'Model missing',
      'model-without-tools': 'Model without tools',
      timeout: 'Time limit reached',
      canceled: 'Canceled',
      failed: 'Turn failed',
      unclear: 'Outcome unclear',
      interrupted: 'Interrupted by a restart',
      'chat-archived': 'Chat archived',
      'chat-missing': 'Chat missing',
      'answer-unconfirmed': 'Not confirmed'
    }
  }
}
