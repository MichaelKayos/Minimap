/**
 * Die benannten Client-Tokens fremder Clients im Abschnitt *Client-Tokens* der Gruppe „MCP-Server“
 * (agenten-zugriff/15, Q3): Liste, „Neuer Client“, das Token einmal zum Kopieren, Widerrufen mit Rückfrage.
 */
export const clientTokens = {
  section: 'Client-Tokens',
  none: 'Keine Clients',
  /** Wann angelegt, in der Zeile. */
  created: (when: string) => `angelegt ${when}`,
  add: 'Neuer Client',
  name: 'Name',
  create: 'Anlegen',
  cancel: 'Abbrechen',
  /** Über dem Klartext: Er steht nur jetzt da. */
  once: 'Nur jetzt sichtbar',
  token: 'Token',
  variable: 'Variable',
  entry: 'Eintrag',
  copy: 'Kopieren',
  copied: 'Kopiert',
  copyFailed: 'Nicht kopiert',
  done: 'Fertig',
  revoke: 'Widerrufen',
  revokeTitle: (name: string) => `Token von „${name}“ widerrufen?`,
  reasons: {
    'invalid-name': 'Name fehlt',
    'not-loaded': 'Tokens nicht gelesen',
    'write-failed': 'Nicht gespeichert',
    'no-environment': 'Kein Ordner offen',
    'unknown-client': 'Unbekannter Client'
  }
}
