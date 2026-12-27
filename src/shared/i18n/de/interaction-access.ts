/** Aktivierung der Entscheidungen (agent-driven-interactions/10): Vorgabe für alle Ordner und Wahl dieses Ordners. */
export const interactionAccess = {
  /** Die Einstellung in der Liste der Erweiterungen. */
  globalDefault: 'Für alle Ordner ein',
  /** Der Skill für Agenten (Ticket 14, Q79: Name minimap-interactions). */
  skill: 'Skill minimap-interactions für Agenten',
  choice: {
    default: (on: boolean) => `Wie für alle Ordner (${on ? 'ein' : 'aus'})`,
    on: 'Ein',
    off: 'Aus'
  },
  state: {
    active: 'Aktiv',
    inactive: 'Inaktiv',
    unsupported: 'Nicht unterstützt',
    unsaved: 'Nicht gespeichert'
  },
  /** Die Dateien, die eine eigene Seite als Kopie braucht, im Rahmen der Frage (Ticket 10, gebaut in 09). */
  files: {
    heading: 'Dateien',
    /** Die Art eines Projektinhalts (Ticket 19). */
    kind: {
      document: 'Dokument',
      ticket: 'Ticket',
      csv: 'CSV',
      json: 'JSON',
      diff: 'Diff',
      image: 'Bild',
      research: 'Recherche',
      answer: 'Agentenantwort'
    },
    decision: {
      ask: 'Nicht entschieden',
      deny: 'Abgelehnt',
      once: 'Einmal erlaubt',
      interaction: 'Erlaubt bis Widerruf'
    },
    target: { outside: 'Außerhalb des Ordners', missing: 'Fehlt', 'too-large': 'Zu groß' },
    choice: { deny: 'Ablehnen', once: 'Einmal', interaction: 'Bis Widerruf', revoke: 'Widerrufen' },
    /** Die Datei mit ihrem Zweck, für Vorleser als Name der Gruppe. */
    item: (path: string, purpose: string) => `${path}: ${purpose}`
  },
  /** Die Netzaufrufe einer eigenen Seite im Rahmen der Frage (Ticket 35); Entscheidung und Aktionen wie bei Dateien. */
  network: {
    heading: 'Netzaufrufe',
    data: 'Daten',
    outcome: {
      received: 'Abgerufen',
      kept: 'Letzter Stand',
      'blocked-target': 'Ziel gesperrt',
      'blocked-redirect': 'Weiterleitung gesperrt',
      offline: 'Offline',
      timeout: 'Zeitüberschreitung',
      'too-large': 'Zu groß',
      'unsupported-format': 'Format nicht unterstützt',
      failed: 'Fehlgeschlagen'
    },
    /** Methode, Ziel und Zweck, für Vorleser als Name der Gruppe. */
    item: (method: string, url: string, purpose: string) => `${method} ${url}: ${purpose}`
  }
}
