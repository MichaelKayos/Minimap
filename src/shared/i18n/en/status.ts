import type { StatusMessages } from '../de/status'

export const status: StatusMessages = {
  session: {
    'needs-you': 'needs you',
    free: 'ready',
    running: 'running',
    ended: 'ended'
  },
  subagent: {
    running: 'running',
    finished: 'done',
    unknown: 'unknown'
  },
  unnamedSubagent: 'Subagent',
  location: {
    app: 'App',
    terminal: 'Terminal',
    background: 'Background',
    nowhere: 'nowhere'
  },
  sessionHint: {
    'needs-you': "needs you: can't continue without you, for example a permission or a question",
    free: 'ready: done, waiting for your next message',
    running: 'running: working, nothing for you to do',
    ended: 'ended: the conversation is kept and can be resumed'
  },
  locationHint: {
    app: 'App: running here in Minimap',
    terminal: 'Terminal: running in another terminal',
    background: 'Background: running in the background, no terminal open',
    nowhere: 'nowhere: ended'
  },
  stopPhase: {
    checking: 'Minimap is checking whether the session is still running …',
    confirming: 'Waiting for confirmation …',
    disconnecting: 'Disconnecting the terminal …',
    verifying: 'Minimap is checking the status after disconnecting …',
    stopping: 'Claude Code is ending the session …'
  }
}
