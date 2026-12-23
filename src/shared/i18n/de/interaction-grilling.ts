/**
 * Die Fragerunde im App-Rahmen (agent-driven-interactions/15, fuehrung.md „Grilling“): geführte Frage, Übersicht,
 * Kommentar, eigene Antwort, Rückfrage und Sammelwahl. Status immer als Wort, nie nur als Zeichen.
 */
import type { StaleCause, StepState } from '../../interactions/quick/grilling-round'

export const interactionGrilling = {
  round: 'Fragerunde',
  /** Ohne Gesamtzahl, solange offene Antworten weitere Fragen freischalten können; nie in Prozent. */
  progress: (done: number, total?: number) =>
    total === undefined ? `${done} bestätigt` : `${done} von ${total} bestätigt`,
  overview: 'Übersicht',
  states: {
    open: 'Offen',
    draft: 'Entwurf',
    confirmed: 'Bestätigt',
    stale: 'Erneut prüfen',
    skipped: 'Übersprungen'
  } satisfies Record<StepState, string>,
  stale: {
    reactivated: 'Zweig wieder aktiv',
    prerequisite_changed: 'Voraussetzung geändert',
    recommendation_changed: 'Empfehlung geändert'
  } satisfies Record<StaleCause, string>,
  steps: 'Fragen',
  stepButton: (index: number, label: string) => `${index} · ${label}`,
  stepName: (label: string, state: string) => `${label}, ${state}`,
  why: 'Warum diese Empfehlung?',
  own: 'Eigene Antwort',
  ownEdit: 'Antwort bearbeiten',
  ownValue: (text: string) => `Eigene Antwort: ${text}`,
  apply: 'Übernehmen',
  cancel: 'Abbrechen',
  comment: 'Kommentar',
  commentOf: (question: string) => `Kommentar zu ${question}`,
  commentValue: (text: string) => `Kommentar: ${text}`,
  done: 'Fertig',
  research: 'Hintergrund anfragen',
  researchScope: 'Umfang: nur diese Frage',
  researchSend: 'Frage senden',
  researchSent: 'Rückfrage gesendet',
  back: 'Zurück',
  skip: 'Überspringen',
  next: 'Weiter',
  review: 'Auswahl prüfen',
  missing: 'Antwort fehlt',
  open: 'Offen',
  confirmed: 'Bestätigt',
  none: 'Keine',
  edit: 'Ändern',
  check: 'Prüfen',
  takeRecommended: 'Empfehlungen übernehmen',
  replaces: (count: number) => (count === 1 ? '1 Antwort wird ersetzt' : `${count} Antworten werden ersetzt`),
  replace: 'Ersetzen'
}

export type InteractionGrillingMessages = typeof interactionGrilling
