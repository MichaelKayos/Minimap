import type { StatusMessages } from '../de/status'

export const status: StatusMessages = {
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
  unnamedSubagent: 'Subagent',
  origin: {
    app: 'App',
    vscode: 'VS Code',
    cli: 'CLI'
  },
  originBackground: 'Background',
  sessionHint: {
    'needs-you': "needs you: can't continue without you, for example a permission or a question",
    free: 'ready: done, waiting for your next message',
    running: 'running: working, nothing for you to do',
    ended: 'ended: the conversation is kept and can be resumed'
  },
  waitingFor: {
    'permission prompt': 'waiting for your permission',
    'input needed': 'waiting for your input',
    other: (reason) => `waiting for: ${reason}`
  },
  originHint: {
    app: 'Origin: started in the Claude desktop app.',
    vscode: 'Origin: started in the VS Code extension.',
    cli: 'Origin: started in a terminal.'
  },
  originBackgroundHint: 'Running in the background.',
  originUnknown: 'Origin unknown.',
  stopPhase: {
    checking: 'Minimap is checking whether the session is still running …',
    confirming: 'Waiting for confirmation …',
    disconnecting: 'Disconnecting the terminal …',
    verifying: 'Minimap is checking the status after disconnecting …',
    stopping: 'Claude Code is ending the session …'
  }
}
