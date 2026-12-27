/** Arbeitsstände (M15, Ticket 62): technische Fakten, Vorgemerktes und Abschlussvorschlag. */
export const workContextEvents = {
  /** Die Zeile eines Fakts im Inhalt und in der Liste. */
  kinds: {
    test: 'Tests',
    files: 'Geändert',
    run: 'Lauf',
    commit: 'Commit',
    merge: 'Merge',
    ci: 'CI',
    ticket: 'Ticket',
    'feature-done': 'Feature abgeschlossen',
    blocker: 'Blocker',
    session: 'Session',
    compaction: 'Verdichtung'
  },
  outcomes: {
    passed: 'bestanden',
    failed: 'fehlgeschlagen',
    completed: 'abgeschlossen',
    interrupted: 'unterbrochen',
    unknown: 'Ergebnis unbekannt'
  },
  /** Eine Sessionbindung als Fakt: an diesen Stand gebunden oder von ihm gelöst. */
  bindings: { target: 'Schreibziel', none: 'Gelöst' },
  states: { applied: 'Übernommen', held: 'Vorgemerkt', recorded: 'Erfasst', discarded: 'Verworfen' },
  title: 'Ereignisse',
  refresh: 'Arbeitsstand aktualisieren',
  refreshing: 'Wird aktualisiert',
  none: 'Keine Ereignisse',
  held: (count: number) => (count === 1 ? '1 Ergebnis vorgemerkt' : `${count} Ergebnisse vorgemerkt`),
  resume: {
    title: 'Arbeit fortsetzen',
    skip: 'Ohne Übernahme',
    take: 'Übernehmen und fortsetzen',
    /** Schon fortgesetzt: nur noch über das Vorgemerkte entscheiden. */
    takeOnly: 'Übernehmen',
    skipOnly: 'Verwerfen'
  },
  closing: {
    title: 'Arbeitsstand abschließen?',
    causes: { merge: 'Pull Request gemergt', 'feature-done': 'Feature abgeschlossen' },
    openTasks: (count: number) => (count === 1 ? '1 offene Aufgabe' : `${count} offene Aufgaben`),
    openLinks: 'Offene Bezüge',
    later: 'Später',
    continue: 'Weiterarbeiten',
    complete: 'Abschließen'
  }
}
