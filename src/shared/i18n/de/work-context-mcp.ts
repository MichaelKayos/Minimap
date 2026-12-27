/** Lokaler MCP-Zugang in der Rechteansicht (M15, Ticket 69): Terminal-Session, Zustand, Aktionen. */
export const workContextMcp = {
  title: 'Lokales MCP',
  session: 'Terminal-Session',
  noSessions: 'Keine Terminal-Session',
  untitled: 'Unbenannte Session',
  activate: 'Aktivieren',
  grant: 'Freigeben',
  revoke: 'Widerrufen',
  copyText: 'Als Text kopieren',
  copyStates: { copied: 'Kopiert', empty: 'Kein Grundkontext', failed: 'Nicht kopiert' },
  revokeFor: (session: string) => `MCP-Zugang für ${session} widerrufen`,
  states: {
    waiting: 'Wartet auf Verbindung',
    connected: 'Verbunden',
    ended: 'Getrennt',
    revoked: 'Widerrufen',
    expired: 'Abgelaufen'
  },
  failures: {
    unavailable: 'Nicht verfügbar',
    'not-terminal': 'Keine Terminal-Session dieses Ordners',
    'needs-start': 'Erst mit neuem Start',
    'not-found': 'Bindung nicht gefunden',
    'no-environment': 'Kein Ordner geöffnet',
    denied: 'Nicht verbunden',
    storage: 'Nicht gespeichert'
  }
}
