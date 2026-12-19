import type { Messages } from '../de'

/** Local MCP access in the rights view (M15, ticket 69). */
export const workContextMcp: Messages['workContextMcp'] = {
  title: 'Local MCP',
  session: 'Terminal session',
  noSessions: 'No terminal session',
  untitled: 'Untitled session',
  activate: 'Activate',
  grant: 'Grant',
  revoke: 'Revoke',
  copyText: 'Copy as text',
  copyStates: { copied: 'Copied', empty: 'No base context', failed: 'Not copied' },
  revokeFor: (session) => `Revoke MCP access for ${session}`,
  states: {
    waiting: 'Waiting for connection',
    connected: 'Connected',
    ended: 'Disconnected',
    revoked: 'Revoked',
    expired: 'Expired'
  },
  failures: {
    unavailable: 'Not available',
    'not-terminal': 'No terminal session of this folder',
    'needs-start': 'Only with a new start',
    'not-found': 'Binding not found',
    'no-environment': 'No folder open',
    denied: 'Not connected',
    storage: 'Not saved'
  }
}
