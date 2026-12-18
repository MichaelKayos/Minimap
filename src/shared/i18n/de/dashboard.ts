export const dashboard = {
  name: 'Dashboard',
  board: 'Board',
  resume: 'Workspace fortsetzen',
  review: 'Zur Prüfung',
  more: 'Alle anzeigen',
  less: 'Weniger anzeigen',
  empty: 'Keine aktiven Sessions',
  clear: 'Keine Tickets zur Prüfung',
  unknown: 'Status unbekannt',
  unavailable: 'Der Projektstand ist noch nicht verfügbar.',
  since: 'Seit deinem Besuch',
  seen: 'Alles gesehen',
  commit: 'Commit',
  clean: 'Keine Änderungen',
  changed: (count: number) => (count === 1 ? '1 Datei geändert' : `${count} Dateien geändert`)
}
