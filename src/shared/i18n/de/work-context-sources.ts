/** Wissensquellen einer Session (M15, Ticket 63; Clickdummy Weg 04): Ziel, Version, Verwendung, Widerruf. */
export const workContextSources = {
  title: 'Wissensquellen',
  open: (count: number) => `Quellen · ${count}`,
  chooseSession: 'Zielsession wählen',
  noSessions: 'Keine Session',
  target: (session: string) => `Ziel · ${session}`,
  foreign: 'Anderes Projekt',
  readOnly: 'Nur lesen',
  link: 'Verknüpfen',
  remove: (name: string) => `Quelle ${name} entfernen`,
  version: (name: string) => `Version · ${name}`,
  dynamic: 'Dynamisch',
  fixed: (revision: number, name?: string) => `Fest · V${revision}${name ? ` ${name}` : ''}`,
  load: 'Nachladen',
  revoke: 'Widerrufen',
  statuses: {
    linked: 'Verknüpft · Noch nicht freigegeben',
    released: 'Noch nicht verwendet',
    prepared: (revision: number) => `Bestätigt · V${revision} · Noch nicht übermittelt`,
    used: (revision: number) => `Verwendet · V${revision}`,
    unclear: (revision: number) => `Übermittlung ungewiss · V${revision}`,
    revoked: 'Freigabe widerrufen'
  },
  lastUsed: (revision: number) => `Zuletzt verwendet · V${revision}`,
  newer: 'Neue Version verfügbar',
  /** Ein übermittelter Abschnitt ist heute privat (S-37). */
  withdrawn: 'Zugriff widerrufen',
  earlier: 'Frühere Wissensquellen',
  earlierUsed: (revision: number) => `Frühere Wissensquelle · V${revision} verwendet`,
  earlierUnclear: (revision: number) => `Frühere Wissensquelle · V${revision} Übermittlung ungewiss`,
  removed: 'Quelle gelöscht',
  confirmLoad: 'Nachladen bestätigen',
  loadFor: (name: string, revision: number, session: string) => `${name} · V${revision} → ${session}`,
  noSections: 'Keine lesbaren Abschnitte',
  confirm: 'Auswahl freigeben und laden',
  cancel: 'Abbrechen',
  done: 'Fertig',
  /** Die Zeile im Anhang, die der Agent liest. */
  readOnlyFrom: (project: string) => `Wissensquelle · Nur lesen · ${project}`
}
