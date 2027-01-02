import type { remoteLoading as german } from '../de/remote-loading'

/** Worauf eine Ansicht der Handyseite wartet (Teil von `remote.ts`, remote-control/374). */
export const remoteLoading: typeof german = {
  chats: 'Chats are coming from your computer',
  messages: 'Messages are coming from your computer',
  chat: {
    project: 'Opening project …',
    history: 'Loading history …',
    messages: 'Loading new messages …'
  },
  earlier: 'Earlier messages are coming from your computer',
  details: 'Details are coming from your computer',
  picture: 'The image is coming from your computer',
  work: 'Work is coming from your computer',
  done: 'Finished work is coming from your computer',
  features: 'Features are coming from your computer',
  inbox: 'The inbox is coming from your computer',
  projects: 'Projects are coming from your computer',
  agents: 'Agents are coming from your computer',
  projectChecks: 'Checks are coming from your computer',
  pages: 'Reports are coming from your computer',
  page: 'The report is coming from your computer',
  changes: 'Changes are coming from your computer',
  document: 'The document is coming from your computer',
  late: 'Your computer is taking longer.',
  checks: (platform) => `Checks are coming from ${platform}`,
  discussion: (platform) => `Comments are coming from ${platform}`,
  platformLate: (platform) => `${platform} is taking longer. Everything else is ready.`,
  platformSlow: (platform) => `${platform} is taking longer.`,
  newer: (from) => `News is coming from ${from}`,
  newerHere: 'News is coming from your computer',
  sync: 'Syncing with the Git server',
  syncLate: 'The Git server is taking longer. Everything else is ready.',
  stand: 'As of:',
  again: 'Retry',
  fresh: 'Updated'
}
