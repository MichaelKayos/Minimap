import type { sessionStart as de } from '../de/session-start'

export const sessionStart: typeof de = {
  prompt: 'Task',
  placeholder: 'Message the agent',
  mainFolder: 'Main folder',
  start: 'Start session',
  starting: 'Starting …',
  reasons: {
    empty: 'Task missing',
    'too-large': 'Task too long',
    'no-history': 'History not readable'
  }
}
