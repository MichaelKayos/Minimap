/** Startseite und Aufbau einer Session. */
export const start = {
  title: 'Startseite',
  openFolder: 'Ordner öffnen',
  recent: 'Zuletzt geöffnet',
  listFailed: (error: string) => `Die Liste ließ sich nicht laden: ${error}`,
  noEnvironments: 'Noch keine Umgebung geöffnet.',
  loadingEnvironments: 'Umgebungen werden geladen …',
  sessionCount: (count: number) => (count === 1 ? '1 Session' : `${count} Sessions`),
  unknownSessionCount: '– Sessions',
  forget: 'Aus der Liste entfernen',
  forgetNamed: (name: string) => `${name} aus der Liste entfernen`,
  opening: 'Umgebung wird geöffnet …',
  overviewFailed: 'Die Session-Übersicht konnte nicht aktualisiert werden.',
  steps: {
    label: 'Aufbau der Session',
    folder: 'Startordner geprüft',
    started: 'Session gestartet',
    found: 'Session gefunden',
    connecting: 'Terminal wird verbunden',
    drawing: 'Erstes Bild',
    waking: 'Session wird geweckt',
    failed: (step: string) => `${step} gescheitert`,
    slow: 'Das dauert länger als üblich.',
    confirmTitle: 'In Minimap bestätigen',
    confirmText: 'Minimap startet die Session noch einmal in einem Terminal hier im Fenster. Dort fragt Claude Code selbst nach, etwa ob du dem Ordner vertraust oder ohne jede Rückfrage arbeiten willst. Entscheide dort; die Session startet danach von selbst.',
    retry: 'Erneut versuchen'
  }
}

export type StartMessages = typeof start
