import type { BrainStop } from '../../contract/minimap-agents'
import type { agentMessages as German } from '../de/agent-messages'
import { shownView } from '../shown-view'
import { callRefusals } from './call-refusals'
import { sessionDialogs } from './sessionDialogs'
import { sidebar } from './sidebar'

const brainStops = {
  'provider-off': 'Provider disabled',
  'account-missing': callRefusals['account-missing'],
  'account-off': callRefusals['account-off'],
  'project-unknown': callRefusals['project-unknown'],
  'not-permitted': 'A rule of the folder does not allow it',
  'git-unusable': 'Git is missing or too old',
  unavailable: 'Provider does not respond'
} satisfies Record<Exclude<BrainStop, 'signed-out'>, string>

const brainWays: Partial<Record<BrainStop, string>> = {
  'provider-off': 'Settings › Providers › Defaults',
  'not-permitted': 'Settings › Providers › Defaults › Rules',
  'account-missing': 'Settings › Providers › Accounts',
  'account-off': 'Settings › Providers › Accounts'
}

function unavailable(stop?: BrainStop): string {
  if (!stop) return 'Claude Code was not available just now.'
  if (stop === 'signed-out') return 'Sign in to Claude Code for answers: Settings › Providers › Accounts.'
  const way = brainWays[stop]
  return `Claude Code is not available in this project: ${brainStops[stop]}.${way ? ` Change it: ${way}.` : ''}`
}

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
    checkDurations: 'Check durations',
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
      viewAndOffer: (view: string, stop?: BrainStop) =>
        [shownView(view, shownWords), ...(stop ? [unavailable(stop)] : [])].join('\n\n'),
      unavailable,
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
      storage: 'Session not saved',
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
      'folder-missing': 'Folder of the message is missing',
      'chat-archived': 'Chat archived',
      'chat-missing': 'Chat missing',
      'answer-unconfirmed': 'Not confirmed'
    }
  }
}
