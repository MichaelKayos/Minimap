/** Austausch mit dem Studio (agent-driven-interactions/20): Fassung ins Studio, Studio-Stand zur Entscheidung. */
export const studioExchange = {
  /** Der Knopf im Rahmen einer Custom-Seite und der Dialog mit der Wahl der Version. */
  toStudio: 'Im Studio öffnen',
  chooseVersion: 'Version für das Studio',
  version: (version: number, current: boolean) => (current ? `Version ${version} (gezeigt)` : `Version ${version}`),
  open: 'Öffnen',
  cancel: 'Abbrechen',
  close: 'Schließen',
  loading: 'Versionen werden geladen',
  /** Name des Prototyps, wenn die Frage keinen Titel hat. */
  untitled: 'Ohne Titel',
  /** Der Dialog zum Eintrag „Zur Entscheidung stellen …“ im Menü eines Prototyps (`studio.menu.offer`). */
  offerHeading: (name: string) => `„${name}“ zur Entscheidung stellen`,
  recipient: 'Empfänger',
  noSession: 'Keine Session zugeordnet',
  send: 'Zur Entscheidung stellen',
  offered: 'Zur Entscheidung gestellt',
  /** Frage und Optionen der neuen Entscheidung. */
  question: 'Diesen Stand übernehmen?',
  adopt: 'Übernehmen',
  discard: 'Verwerfen',
  failed: {
    unsupported: 'Nicht unterstützt',
    missing: 'Stand fehlt',
    unauthorized: 'Session nicht verbunden',
    gone: 'Nicht mehr vorhanden',
    'too-large': 'Zu groß',
    check_failed: 'Prüfung gesperrt',
    'no-environment': 'Kein Ordner geöffnet',
    failed: 'Fehlgeschlagen'
  }
}
