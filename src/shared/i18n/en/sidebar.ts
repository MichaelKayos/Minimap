import type { SidebarMessages } from '../de/sidebar'

/** Texts: see ../index.ts. Section `sidebar`: side panel with explorer and session tree (sessions/42). */
export const sidebar: SidebarMessages = {
  label: 'Sidebar',
  explorer: 'Explorer',
  sessions: 'Sessions',
  nav: {
    label: 'Views',
    allSessions: 'All sessions',
    features: 'Feature Backlog',
    newSessionWithOptions: 'New session with options …',
    newFeature: 'New feature …'
  },
  collapseAll: 'Collapse all',
  search: 'Search sessions',
  noMatch: (query) => `No session matches “${query}”.`,
  clearSearch: 'Clear search',
  empty: 'No sessions are running in this folder.',
  newSession: 'New session',
  loose: 'No ticket',
  hosted: 'In another app',
  shells: { group: 'Terminals', kind: 'Terminal' },
  ended: (count) => `${count} ended`,
  endedLabel: (count) => (count === 1 ? '1 ended session' : `${count} ended sessions`),
  needsYou: (count) => (count === 1 ? '1 needs you' : `${count} need you`),
  ticket: (number, title) => `Ticket ${number} ${title}`,
  subagents: (count) => (count === 1 ? '1 subagent' : `${count} subagents`),
  /** After the title of a session that already stands in a pane of the arrangement (app-rahmen/39). */
  inField: 'in a pane',
  archiving: 'archiving …',
  resuming: 'resuming …',
  tipHint: 'Click opens full screen · right-click for more',
  cannotOpen: 'Can’t open: Minimap doesn’t know yet where the session runs.',
  retry: 'Try again',
  retryHint: 'Press Enter to try again.',
  menuLabel: (title) => `Actions for “${title}”`,
  menu: {
    open: 'Open',
    beside: 'Open beside',
    rename: 'Rename …',
    archive: 'Archive',
    archiveAll: (count) => (count === 1 ? 'Archive 1 session' : `Archive all ${count}`),
    openTicket: 'Open ticket',
    link: 'Link …',
    changeLink: 'Change link …',
    stop: 'Stop …',
    resume: 'Resume',
    newSession: 'New session for ticket …',
    expand: 'Expand',
    collapse: 'Collapse'
  },
  archiveFailed: (reason) => `Couldn’t archive: ${reason}`,
  archiveSomeFailed: (failed, total, reason) => `Couldn’t archive ${failed} of ${total} sessions: ${reason}`,
  resizer: {
    label: 'Sidebar width',
    title: 'Drag to change the width, double-click to reset',
    value: (pixels) => `${pixels} pixels`
  }
}
