import type { EdgeCase } from '@clickdummy/kit'

export const states: Record<string, string> = {
  liste: 'Kein Chat offen: Sessions',
  chat: 'Chat mit Abzweigungen im Verlauf',
  zweig: 'Abgezweigter Chat',
  lauf: 'Abzweigen, während der Agent arbeitet',
  frueher: 'Ab einer früheren Antwort abzweigen',
  frage: 'Zweig wartet auf eine Antwort',
  karte: 'Mindmap',
  auswahl: 'Zweige auswählen',
  konzept: 'Konzept aus drei Zweigen',
  entwurf: 'Konzept: Entwurf vollständig',
  muendung: 'Mindmap mit Pull Request'
}

export const edgeCases: Record<string, EdgeCase> = {
  leer: { label: 'Noch keine Session' }
}

export const hint =
  'Unten tippen und „Abzweigen“ (neben Senden) wählen: Die Nachricht beginnt einen eigenen Chat. Oben rechts steht die ' +
  'Mindmap. Dort „Zusammenführen“ wählen, Zweige antippen, Konzept beginnen, Frage beantworten, Draft-PR anlegen.'
