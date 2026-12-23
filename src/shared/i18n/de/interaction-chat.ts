/** Interaktionen im nativen Chat (native-agent-sessions/47): Karte, Rückfrage und Bitte um Darstellung. */
import type { InteractionBlockKind } from '../../sessions/native-blocks/interaction'

/** Was die Session an Name, ID, Fassung und Frage einer Interaktion erhält; mehr gibt der Chat nie frei. */
export interface ReleasedFields {
  name: string
  id: string
  version: number
  question?: string
  /** Die Fundstelle (Ticket 18): eine Markierung oder ein Abschnitt der Fassung. */
  place?: string
}

export const interactionChat = {
  kind: {
    guided: 'Geführte Schritte',
    decision: 'Entscheidung',
    quiz: 'Quiz',
    report: 'Bericht'
  } satisfies Record<InteractionBlockKind, string>,
  open: 'Großansicht öffnen',
  ask: 'Rückfrage',
  own: 'Eigene Antwort',
  request: 'Interaktiv darstellen …',
  /** Die gewählte Option einer Frage, als Wort neben ihr. */
  chosen: 'Gewählt',
  /** Eine neuere Version ersetzt die an dieser Stelle gezeigte. */
  newer: (version: number) => `Neue Version ${version}`,
  /** Die Interaktion steht gerade in der Großansicht. */
  inLarge: 'In der Großansicht',
  backToSession: 'Zur Session',
  /** Warum eine Aktion im Chat nicht geht, als Wort. */
  refusal: {
    missing: 'Nicht mehr vorhanden',
    'other-session': 'Andere Session',
    observing: 'Nur lesen',
    disconnected: 'Getrennt',
    final: 'Abgeschlossen',
    stale: 'Neue Version',
    running: 'Auftrag läuft',
    ended: 'Beendet'
  },
  /** Die Rückfrage, wie sie die Session erhält. */
  askText: (fields: ReleasedFields, text: string) =>
    `Rückfrage zu „${fields.name}“ (Interaktion ${fields.id}, Fassung ${fields.version})` +
    (fields.question ? `\nFrage: ${fields.question}` : '') +
    (fields.place ? `\nFundstelle: ${fields.place}` : '') +
    `\n\n${text}`,
  /** Die Bitte um eine interaktive Darstellung (Q12), wie sie die Session erhält. */
  requestText: (fields: ReleasedFields) =>
    `Bitte stelle „${fields.name}“ (Interaktion ${fields.id}, Fassung ${fields.version}) interaktiv im Gespräch dar.`,
  requestLatest: 'Bitte stelle deine letzte Antwort interaktiv im Gespräch dar.',
  /** Der Bezug der Bitte ohne aktuelle Interaktion. */
  latestAnswer: 'Letzte Antwort'
}

export type InteractionChatMessages = typeof interactionChat
