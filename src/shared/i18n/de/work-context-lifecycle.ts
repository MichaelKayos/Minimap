/** Arbeitsstände (M15, Ticket 57): Lebenszyklus, Archiv, Verknüpfungen und Zuordnung des Ordners. */
export const workContextLifecycle = {
  state: 'Zustand',
  menu: (state: string) => `Zustand ${state} ändern`,
  actions: {
    pause: 'Pausieren',
    resume: 'Fortsetzen',
    complete: 'Abschließen',
    archive: 'Archivieren',
    restore: 'Wiederherstellen'
  },
  /** Fortsetzen eines abgeschlossenen Stands. */
  reopen: 'Wiederaufnehmen',
  confirmComplete: 'Arbeitsstand abschließen?',
  keepWorking: 'Weiterarbeiten',
  notices: { paused: 'Automatik pausiert', completed: 'Nur lesbar', archived: 'Nur lesbar' },
  archive: 'Archiv',
  archiveList: 'Archivierte Arbeitsstände',
  emptyArchive: 'Keine archivierten Arbeitsstände',
  links: {
    title: 'Verknüpfungen',
    none: 'Ohne Verknüpfung',
    kinds: { feature: 'Feature', ticket: 'Ticket', branch: 'Branch', file: 'Datei' },
    statuses: { current: 'Aktuell', changed: 'Geändert', missing: 'Fehlt', unknown: 'Nicht prüfbar' },
    elsewhere: 'Andere Arbeitskopie',
    kind: 'Art der Verknüpfung',
    ref: 'Verweis',
    add: 'Verknüpfen',
    remove: (label: string) => `${label} entfernen`,
    adopt: 'Fassung übernehmen'
  },
  relink: {
    title: 'Ordner zuordnen',
    causes: { moved: 'Verschoben', 'path-reused': 'Pfad neu belegt', unreadable: 'Git-Ordner nicht lesbar' },
    start: 'Zuordnen',
    choices: 'Projekt wählen',
    project: (path: string, count: number) => `${path} · ${count === 1 ? '1 Stand' : `${count} Stände`}`,
    previous: 'Bisher',
    newProject: 'Neues Projekt',
    confirm: 'Zuordnen',
    cancel: 'Abbrechen'
  }
}
