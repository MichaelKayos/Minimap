import type { StartMessages } from '../de/start'

export const start: StartMessages = {
  title: 'Start',
  openFolder: 'Open folder',
  recent: 'Recently opened',
  listFailed: (error) => `Could not load the list: ${error}`,
  noEnvironments: 'No environment opened yet.',
  loadingEnvironments: 'Loading environments …',
  sessionCount: (count) => (count === 1 ? '1 session' : `${count} sessions`),
  unknownSessionCount: '– sessions',
  forget: 'Remove from list',
  forgetNamed: (name) => `Remove ${name} from the list`,
  opening: 'Opening environment …',
  overviewFailed: 'Could not update the session overview.',
  steps: {
    label: 'Starting the session',
    folder: 'Start folder checked',
    started: 'Session started',
    found: 'Session found',
    connecting: 'Connecting terminal',
    drawing: 'First picture',
    waking: 'Waking the session',
    failed: (step) => `${step} failed`,
    slow: 'This is taking longer than usual.',
    confirmTitle: 'Confirm in Minimap',
    confirmText: 'Minimap starts the session again in a terminal here in the window. There Claude Code asks for itself, for example whether you trust the folder or want to work without any prompts. Decide there; the session then starts on its own.',
    retry: 'Try again'
  }
}
