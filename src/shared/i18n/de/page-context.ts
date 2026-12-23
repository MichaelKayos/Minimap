/** Was der Composer der rechten Seitenleiste über die sichtbare Seite sagt und anbietet. */
export const pageContext = {
  chip: 'Seite',
  include: 'Seite mitsenden',
  exclude: 'Seite nicht mitsenden',
  quickActions: 'Schnellaktionen',
  /** Kopf des Kontexts, den der Auftrag mitbekommt; die Zeilen folgen. */
  heading: 'Was ich gerade sehe:',
  /** Zeilen unter der Seite (agenten-zugriff/05): dieselbe Fassung zeigt `view.show`. */
  facts: {
    line: (line: number): string => `Zeile ${line}`,
    selection: (from: number, to: number): string =>
      from === to ? `Auswahl in Zeile ${from}` : `Auswahl Zeile ${from}–${to}`,
    status: (word: string): string => `Status: ${word}`,
    unknownStatus: 'unbekannt',
    ticket: (ticket: string): string => `Ticket: ${ticket}`,
    filter: (filter: string): string => `Filter: ${filter}`,
    beside: (label: string): string => `Daneben: ${label}`,
    base: {
      head: 'gegen HEAD',
      index: 'im Index',
      worktree: 'im Arbeitsordner',
      commit: 'eines Commits',
      stash: 'eines Stashs',
      branch: 'gegen den Branch'
    }
  },
  pages: {
    grid: 'Alle Sessions',
    file: 'Datei',
    session: 'Session',
    shell: 'Terminal',
    diff: 'Änderungen',
    run: 'Workflow-Lauf',
    board: 'Board',
    features: 'Feature Backlog',
    workflows: 'Workflows',
    review: 'Prüfung',
    worktree: 'Worktree',
    page: 'Seite'
  },
  actions: {
    explainFile: ['Datei erklären', 'Erkläre, was diese Datei tut und wie sie mit dem Rest zusammenhängt.'],
    reviewFile: ['Datei prüfen', 'Prüfe diese Datei auf Fehler, Lücken und unklare Stellen.'],
    reviewDiff: ['Änderungen prüfen', 'Prüfe diese Änderungen auf Fehler und Risiken.'],
    commitMessage: ['Commit-Text vorschlagen', 'Schlage einen Commit-Text für diese Änderungen vor.'],
    summarizeSession: [
      'Session zusammenfassen',
      'Fasse zusammen, was in dieser Session bisher passiert ist und was offen ist.'
    ],
    nextTicket: ['Nächstes Ticket', 'Welches Ticket dieses Features sollte als Nächstes umgesetzt werden, und warum?'],
    featureStatus: ['Stand des Features', 'Fasse den Stand dieses Features zusammen: fertig, offen, blockiert.'],
    prioritize: ['Backlog ordnen', 'Schlage eine Reihenfolge für die sichtbaren Features vor.'],
    sessionsStatus: ['Stand der Sessions', 'Welche Sessions brauchen mich gerade, und was ist jeweils zu tun?'],
    explainTerminal: ['Ausgabe erklären', 'Erkläre die letzte Ausgabe in diesem Terminal.'],
    explainPage: ['Seite erklären', 'Erkläre, was ich auf dieser Seite sehe und was ich hier tun kann.']
  }
}
