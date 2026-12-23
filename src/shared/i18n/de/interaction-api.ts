/**
 * API-Vergleich (agent-driven-interactions/54): Änderungen am Vertrag mit ihren Verbrauchern und der Migrationsweg.
 * Eine Änderung ohne genannte Verbraucher heißt nie verträglich, nur ohne bekannte Verbraucher.
 */
export const interactionApi = {
  endpoint: 'Endpunkt',
  changes: 'Vertragsänderungen',
  change: 'Änderung',
  before: 'Vorher',
  after: 'Nachher',
  clients: 'Verbraucher',
  noClients: 'Keine bekannten Verbraucher',
  policy: 'Vorgehen',
  policies: {
    preserve: 'Bestehenden Vertrag erhalten',
    version: 'Neue Version einführen',
    defer: 'Änderungen vertagen'
  },
  note: 'Migrationshinweis',
  noNote: 'Kein Hinweis'
}

export type InteractionApiMessages = typeof interactionApi
