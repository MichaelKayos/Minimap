export const manual = {
  home: 'Übersicht',
  catalog: 'Artikelliste',
  close: 'Artikelliste schließen',
  english: 'EN',
  fallback: 'Dieser Artikel ist derzeit nur auf Englisch verfügbar.',
  toc: 'Auf dieser Seite',
  groups: {
    tutorial: 'Tutorials',
    'how-to': 'Anleitungen',
    reference: 'Referenz',
    explanation: 'Erklärungen'
  },
  questions: {
    tutorial: 'Wie fange ich an?',
    'how-to': 'Wie erledige ich eine Aufgabe?',
    reference: 'Was kann ich nachschlagen?',
    explanation: 'Wie funktioniert das Board?'
  },
  search: 'Handbuch durchsuchen',
  clear: 'Suche leeren',
  empty: 'Keine Treffer',
  results: (count: number) => `Artikel (${count})`
}

export type ManualMessages = typeof manual
