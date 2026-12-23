/** Der Baustein `quiz` (agent-driven-interactions/28): Lernmodus, Selbsttest, Übersicht, Auswertung und Versuche. */
import type { QuizMode, QuizTaskStatus } from '../../interactions/quiz-attempt'
import type { QuizShareScope } from '../../interactions/quiz-share'

export const interactionQuiz = {
  mode: { learn: 'Lernen', test: 'Selbsttest' } satisfies Record<QuizMode, string>,
  modeLabel: 'Modus',
  goal: 'Lernziel',
  tasks: (count: number) => (count === 1 ? '1 Aufgabe' : `${count} Aufgaben`),
  passAt: (percent: number) => `Bestanden ab ${percent} %`,
  start: 'Quiz starten',
  /** Kopf einer Aufgabe: Modus, Stelle und Anzahl, bei einer Wiederholung mit Hinweis darauf. */
  position: (mode: string, index: number, count: number, retry: boolean) =>
    `${retry ? `${mode} · Wiederholung` : mode} · ${index} von ${count}`,
  points: (points: string) => (points === '1' ? '1 Punkt' : `${points} Punkte`),
  ofPoints: (score: string, possible: string) =>
    possible === '1' ? `${score} von 1 Punkt` : `${score} von ${possible} Punkten`,
  answer: 'Antwort',
  yes: 'Wahr',
  no: 'Falsch',
  showHint: 'Hinweis anzeigen',
  hint: 'Hinweis',
  check: 'Antwort prüfen',
  mark: 'Für später markieren',
  unmark: 'Markierung entfernen',
  marked: 'Markiert',
  back: 'Zurück',
  next: 'Weiter',
  toReview: 'Zur Übersicht',
  review: 'Antworten prüfen',
  edit: 'Ändern',
  finish: 'Auswertung',
  submit: 'Abgeben',
  missing: 'Antwort fehlt',
  missingCount: (count: number) => (count === 1 ? '1 Antwort fehlt' : `${count} Antworten fehlen`),
  noAnswer: 'Keine Antwort',
  yourAnswer: 'Deine Antwort',
  solution: 'Lösung',
  explanation: 'Erklärung',
  evidence: 'Beleg',
  status: {
    correct: 'Richtig',
    partial: 'Teilweise richtig',
    wrong: 'Falsch',
    empty: 'Leer',
    pending: 'Bewertung offen',
    graded: 'Bewertet'
  } satisfies Record<QuizTaskStatus, string>,
  verdict: { passed: 'Bestanden', failed: 'Nicht bestanden', no_threshold: 'Ohne Grenze' },
  provisional: 'Vorläufig',
  noScorable: 'Keine bewertbaren Aufgaben',
  result: 'Auswertung',
  attemptName: (number: number) => `Versuch ${number}`,
  retryOf: (number: number) => `Wiederholung von Versuch ${number}`,
  retry: 'Fehler wiederholen',
  restart: 'Neuer Versuch',
  attempts: (count: number) => `Versuche (${count})`,
  local: 'Nur lokal',
  /** Teilen eines abgegebenen Versuchs (agent-driven-interactions/29). */
  share: 'Ergebnis teilen',
  shareScope: 'Umfang',
  shareScopes: { aggregate: 'Nur Punktestand', selected: 'Ausgewählte Antworten' } satisfies Record<
    QuizShareScope,
    string
  >,
  shareFields: 'Übermittelte Felder',
  shareConfirm: 'Teilen',
  shareCancel: 'Abbrechen',
  shared: (scope: string, delivery: string) => `Geteilt · ${scope} · ${delivery}`
}

export type InteractionQuizMessages = typeof interactionQuiz
