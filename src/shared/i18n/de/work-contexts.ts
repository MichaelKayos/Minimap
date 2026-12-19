/** Arbeitsstände (M15, Ticket 50): Rückfrage, wenn ein Entwurf beim Schließen nicht gesichert ist. */
export const workContexts = {
  draft: {
    leaveUnsaved: 'Entwurf zum Arbeitsstand nicht gesichert',
    leaveDetail: 'Die letzte bestätigte Fassung bleibt erhalten.',
    saveAgain: 'Erneut sichern',
    returnToDraft: 'Zurück zum Entwurf',
    discard: 'Entwurf verwerfen'
  },
  /** Bereich, Liste und Editor (Ticket 53). */
  title: 'Arbeitsstände',
  list: 'Arbeitsstände des Projekts',
  search: 'Arbeitsstände durchsuchen',
  searchPlaceholder: 'Stand …',
  stateFilter: 'Zustand',
  allStates: 'Alle Zustände',
  empty: 'Noch keine Arbeitsstände',
  noMatch: 'Keine passenden Arbeitsstände',
  create: 'Arbeitsstand anlegen',
  newContext: 'Neuer Arbeitsstand',
  name: 'Name des Arbeitsstands',
  ref: 'Ticket, Feature oder Branch · optional',
  add: 'Anlegen',
  cancel: 'Abbrechen',
  /** Der Zustand als Wort (Lebenszyklus, Ticket 57). */
  states: { active: 'Aktiv', paused: 'Pausiert', completed: 'Abgeschlossen', archived: 'Archiviert' },
  links: (count: number) => (count === 1 ? '1 Verknüpfung' : `${count} Verknüpfungen`),
  noLinks: 'Ohne Verknüpfung',
  damaged: 'Beschädigt',
  changed: (when: string) => `Geändert ${when}`,
  /** Warum ein Arbeitsstand nicht geladen oder gesichert wurde, als Wort. */
  problems: {
    invalid: 'Eingabe ungültig',
    'not-found': 'Nicht gefunden',
    stale: 'Inzwischen geändert',
    busy: 'Gerade belegt',
    corrupt: 'Bestand beschädigt',
    'unsupported-version': 'Neuere App-Fassung nötig',
    storage: 'Nicht gesichert',
    'operation-reused': 'Vorgang schon verwendet',
    'no-environment': 'Kein Projekt',
    unavailable: 'Ordner nicht verfügbar',
    relink: 'Ordner neu zuordnen',
    denied: 'Kein Zugriff'
  },
  editor: {
    sections: { notes: 'Notizen', decisions: 'Entscheidungen', tasks: 'Aufgaben' } as Record<string, string>,
    entry: (section: string, index: number) => `${section}, Eintrag ${index}`,
    noEntries: 'Noch keine Einträge',
    addEntry: 'Eintrag hinzufügen',
    removeEntry: 'Eintrag entfernen',
    editSection: (section: string) => `${section} bearbeiten`,
    details: 'Name und Verknüpfungen',
    path: 'Pfad',
    confirm: 'Bestätigen',
    discard: 'Entwurf verwerfen',
    confirmed: (revision: number) => `Bestätigt · Version ${revision}`,
    saved: 'Entwurf gesichert',
    unsaved: 'Entwurf nicht gesichert',
    conflicts: (count: number) => (count === 1 ? '1 Konflikt offen' : `${count} Konflikte offen`),
    otherDrafts: 'Weitere Entwürfe',
    draftFrom: (when: string) => `Entwurf von ${when}`,
    adopt: 'Übernehmen',
    loading: 'Wird geladen'
  }
}
