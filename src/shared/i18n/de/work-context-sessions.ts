/** Sessions und Grundkontext eines Arbeitsstands (M15, Ticket 58; Clickdummy Weg 03, D47, D48, D54). */
export const workContextSessions = {
  /** Der Reiter im Editor und seine Liste. */
  tab: 'Sessions',
  heading: 'Sessions zu diesem Arbeitsstand',
  none: 'Noch keine Sessions zu diesem Arbeitsstand',
  newSession: 'Neue Session',
  newChat: 'Neuer Chat',
  openMain: (title: string) => `${title} in Hauptansicht öffnen`,
  draft: 'Entwurf',
  /** Im leeren Chat. */
  empty: 'Teile deine Gedanken',
  /** Der Anhang am Eingabefeld. */
  notSent: 'Angehängt · Noch nicht gesendet',
  view: 'Grundkontext ansehen',
  remove: 'Kontext entfernen',
  review: 'Neu prüfen',
  without: 'Ohne Kontext',
  choose: 'Arbeitsstand auswählen',
  /** Ein anderes Schreibziel für eine verknüpfte Session (S-30). */
  retarget: 'Schreibziel wechseln',
  sendWithContext: 'Mit Kontext senden',
  /** Warum ein Stand vorgeschlagen wird (D10). */
  reasons: { ticket: 'Ticket', feature: 'Feature', checkout: 'Arbeitskopie', recent: 'Zuletzt verwendet' },
  /** Ursprung, heutige Rolle und verwendete Fassung (D54). */
  /** Das Schreibziel ist pausiert, abgeschlossen oder archiviert; der Chat läuft weiter (S-56). */
  writePaused: 'Schreibzugriff ruht',
  relations: {
    attached: (revision: number) => `Kontext angehängt · V${revision}`,
    used: (revision: number) => `Verwendet · V${revision}`,
    unclear: (revision: number) => `Übermittlung unklar · V${revision}`,
    'earlier-used': (revision: number) => `Früherer Arbeitsstand · V${revision} verwendet`,
    recheck: 'Kontext erneut prüfen',
    revoked: 'Zugriff widerrufen',
    without: 'Ohne Kontext',
    'started-here': 'Hier gestartet · Ohne Kontext',
    earlier: 'Früher zugeordnet · Ohne Kontext'
  }
}
