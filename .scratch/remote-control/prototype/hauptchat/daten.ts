/** Erfundene Sessions des Clickdummys. */
import type { SessionStatus } from '@src/shared/session'

export interface Branched {
  id: string
  title: string
  status: SessionStatus
  /** Pull Request oder Ort, wenn es einen gibt. */
  where?: string
  age: string
  /** Nach welcher Nachricht des Hauptchats sie entstand (Variante B). */
  after: number
}

export const branched: Branched[] = [
  { id: 'csv', title: 'Export als CSV', status: 'needs-you', where: '#361', age: '4 Min.', after: 1 },
  { id: 'start', title: 'Startseite schneller laden', status: 'running', where: '#358', age: '12 Min.', after: 3 },
  { id: 'druck', title: 'Druckansicht für Rechnungen', status: 'free', age: '2 Tage', after: 1 }
]

const topics = ['Suche nach Kunden', 'Rechnungen archivieren', 'Offline lesen', 'Passwort ändern', 'Mahnlauf']
export const many: Branched[] = [
  ...branched,
  ...Array.from({ length: 14 }, (_, at): Branched => ({
    id: `alt-${at}`,
    title: `${topics[at % topics.length]} ${at + 1}`,
    status: at % 3 ? 'ended' : 'free',
    age: `${at + 3} Tage`,
    after: 1
  }))
]

/** Sessions, die nicht aus dem Hauptchat kommen. */
export const others: Branched[] = [
  { id: 'index', title: 'Suchindex auf Teilstrings umstellen', status: 'running', age: '1 Min.', after: 0 },
  { id: 'flaky', title: 'Wackeligen Test im Import finden', status: 'ended', age: '5 Std.', after: 0 }
]

export const chat: { own?: true; text: string }[] = [
  { own: true, text: 'Kunden fragen nach einem Export der Buchungen. Und die Rechnung lässt sich nicht sauber drucken.' },
  {
    text: 'Das sind zwei getrennte Aufgaben:\n\n- **Export:** CSV reicht für den Anfang, mit Filter nach Zeitraum.\n- **Druck:** eigene Ansicht ohne Navigation.'
  },
  { own: true, text: 'Gut. Die Startseite ist außerdem langsam.' },
  { text: 'Der Verlauf der Buchungen lädt alle Zeilen auf einmal. Das lohnt eine eigene Session.' }
]

export const branchChat: { own?: true; text: string }[] = [
  { own: true, text: 'Export der Buchungen als CSV, mit Filter nach Zeitraum.' },
  { text: 'Der Export steht. Offen ist das Trennzeichen: **Semikolon** passt zu Excel auf Deutsch, **Komma** zum Standard.' }
]
