import type { StatusMessages } from '../de/status'

export const status: StatusMessages = {
  autopilotCli: {
    on: 'Autopilot on',
    off: 'Autopilot off',
    free: 'folder available',
    git: 'Git missing or outdated',
    claude: 'Claude missing',
    auth: 'signed out',
    trust: 'folder not trusted',
    ready: 'ready',
    picked: 'picked',
    started: 'started',
    result: 'result',
    fetched: 'fetched',
    advanced: 'fast-forwarded',
    offline: 'offline',
    cleaned: 'removed',
    locked: 'folder locked',
    unavailable: 'unavailable',
    invalid: 'invalid arguments',
    stopped: 'stopped',
    limited: 'waiting'
  },
  limit: {
    until: (time) => `limit until ${time}`,
    open: 'limit reached'
  },
  session: {
    'needs-you': 'needs you',
    free: 'ready',
    running: 'running',
    ended: 'ended'
  },
  sessionCount: {
    'needs-you': (count) => (count === 1 ? 'needs you' : 'need you'),
    free: () => 'ready',
    running: () => 'running',
    ended: () => 'ended'
  },
  subagent: {
    running: 'running',
    finished: 'done',
    unknown: 'unknown'
  },
  unclearSession: 'Unclear',
  unnamedSubagent: 'Subagent',
  origin: {
    app: 'App',
    vscode: 'VS Code',
    cli: 'CLI'
  },
  originBackground: 'Background',
  starter: { autopilot: 'Autopilot', workflow: 'Workflow', automation: 'Automation', inbox: 'Inbox' },
  originAutomatic: 'automatic',
  autopilotRun: {
    running: 'running',
    'in-review': 'in review',
    'question-open': 'question open',
    'check-red': 'check red',
    'needs-you': 'needs you',
    deciding: 'awaiting decision',
    stuck: 'stuck',
    'limit-stopped': 'stopped at limit',
    'prepare-failed': 'preparation failed',
    'start-failed': 'start failed'
  },
  autopilotLimit: { time: 'time' },
  sessionHint: {
    'needs-you': "needs you: can't continue without you, for example a permission or a question",
    free: 'ready: done, waiting for your next message',
    running: 'running: working, nothing for you to do',
    ended: 'ended: the conversation is kept and can be resumed'
  },
  waitingFor: {
    'permission prompt': 'waiting for your permission',
    'input needed': 'waiting for your input',
    /** Das Konto hielt den Start an (mehrere-konten/04). */
    'account-missing': 'account is no longer registered',
    'account-duplicate': 'account is registered twice',
    'account-unreachable': 'account folder is unreachable',
    'account-off': 'account is off in this project',
    'project-unknown': 'cannot tell which project this worktree belongs to',
    other: (reason) => `waiting for: ${reason}`
  },
  originHint: {
    app: 'Origin: started in the Claude desktop app.',
    vscode: 'Origin: started in the VS Code extension.',
    cli: 'Origin: started in a terminal.'
  },
  originBackgroundHint: 'Running in the background.',
  originUnknown: 'Origin unknown.',
  ending: 'ending …',
  stopPhase: {
    checking: 'Minimap is checking whether the session is still running …',
    confirming: 'Waiting for confirmation …',
    disconnecting: 'Disconnecting the terminal …',
    verifying: 'Minimap is checking the status after disconnecting …',
    stopping: 'Claude Code is ending the session …'
  }
}
