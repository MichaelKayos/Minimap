/**
 * Markierungen, Live-Übertragung und Kommunikationsleiste im App-Rahmen (agent-driven-interactions/18, bedienung.md
 * „Prüfen und überarbeiten“, sicherheit.md „Live-Modus“).
 */
import type { ReleasedFields } from './interaction-chat'

/** Warum die Kommunikationsleiste nicht senden kann, als Wort. */
type BarReason = 'terminal' | 'closed' | 'unknown'

export const interactionFeedback = {
  markers: 'Markierungen',
  mark: 'Markieren',
  /** Die Überschrift des Formulars: die Fassung, zu der die Markierung gehört. */
  markHeading: (version: number) => `Feedback zu Version ${version}`,
  place: 'Bereich',
  wholePage: 'Ganze Seite',
  onPage: 'Stelle auf der Seite',
  /** Eine Stelle auf einer Custom-Seite, in CSS-Pixeln des sichtbaren Ausschnitts. */
  point: (x: number, y: number) => `Stelle ${x}, ${y}`,
  pickPoint: 'Stelle wählen',
  comment: 'Was soll sich ändern?',
  send: 'Feedback senden',
  cancel: 'Abbrechen',
  close: 'Schließen',
  version: (version: number) => `Version ${version}`,
  /** Die Gruppe der Markierungen, deren Ziel die gezeigte Fassung nicht mehr hat. */
  orphaned: (count: number) => `Ohne Ziel · ${count}`,
  orphanedWord: 'Ohne Ziel',
  sent: 'Gesendet',
  ask: 'Rückfrage',
  frozenFailed: 'Seite nicht eingefroren',
  /** Das eingefrorene Bild der Seite, auf dem eine Stelle gewählt wird. */
  pageImage: 'Bild der Seite',
  live: 'Live',
  liveHeading: 'Live-Übertragung',
  /** Solange Felder freigegeben sind: das Statuswort mit ihrer Zahl. */
  liveOn: (count: number) => (count === 1 ? 'Live · 1 Feld' : `Live · ${count} Felder`),
  liveFields: 'Felder',
  liveRecipient: (name: string) => `An ${name}`,
  liveRelease: 'Freigeben',
  liveStop: 'Beenden',
  bar: 'Nachricht an die Session',
  barSend: 'Rückfrage senden',
  barRevise: 'Überarbeiten lassen',
  barSent: 'Gesendet',
  barFailed: 'Nicht gesendet',
  barPlace: (place: string) => `Bezug · ${place}`,
  barClearPlace: 'Bezug entfernen',
  barReason: {
    terminal: 'Terminal-Session',
    closed: 'Chat nicht geöffnet',
    unknown: 'Session unbekannt'
  } satisfies Record<BarReason, string>,
  /**
   * Der ausdrückliche Auftrag zur Überarbeitung, wie ihn die Session erhält: Interaktion, Fassung als `baseVersion` und
   * die Zahl der Markierungen dieser Fassung, nie Auswahl, Entwurf oder Antworten.
   */
  reviseText: (fields: ReleasedFields, markers: number, text: string) =>
    `Bitte überarbeite „${fields.name}“ (Interaktion ${fields.id}) ausgehend von Fassung ${fields.version}: ` +
    `update_interaction mit baseVersion ${fields.version}.` +
    (markers ? ` Markierungen dieser Fassung: ${markers} (get_response).` : '') +
    (text ? `\n\n${text}` : '')
}

export type InteractionFeedbackMessages = typeof interactionFeedback
