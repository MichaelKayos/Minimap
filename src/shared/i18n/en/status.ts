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
  location: {
    app: 'App',
    terminal: 'Terminal',
    background: 'Background',
    nowhere: 'nowhere'
  },
  stopPhase: {
    checking: 'Minimap is checking whether the session is still running …',
    confirming: 'Waiting for confirmation …',
    disconnecting: 'Disconnecting the terminal …',
    verifying: 'Minimap is checking the status after disconnecting …',
    stopping: 'Claude Code is ending the session …'
  }
}
