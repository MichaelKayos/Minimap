/** Der App-Rahmen der Interaktionsseiten (agent-driven-interactions/04, bedienung.md). */
import type { InteractionState } from '../../interactions/interaction'
import type { SentAnswer } from '../../interactions/custom-page'

export const interactions = {
  heading: 'Entscheidungen',
  /** Der Knopf über dem Raster: die Zahl der offenen Fragen mit ihrem Wort, ohne offene nur der Name. */
  open: (count: number) => (count ? `Entscheidungen · ${count} offen` : 'Entscheidungen'),
  /** Vor dem Abschalten: verbundene Sessions, die getrennt werden (Satz der Rückfrage wie bei der Inbox). */
  closing: (count: number) =>
    count === 1
      ? '1 Session wird von Entscheidungen getrennt.'
      : `${count} Sessions werden von Entscheidungen getrennt.`,
  empty: 'Keine Entscheidungen',
  list: 'Fragen',
  origin: 'Herkunft',
  unknownSession: 'Unbekannte Session',
  version: (version: number) => `Version ${version}`,
  state: {
    pending: 'Offen',
    published: 'Veröffentlicht',
    answered: 'Beantwortet',
    declined: 'Abgelehnt',
    expired: 'Abgelaufen',
    closed: 'Geschlossen'
  } satisfies Record<InteractionState, string>,
  delivery: { stored: 'Gespeichert', delivered: 'Zugestellt' } satisfies Record<SentAnswer['delivery'], string>,
  /** Der Name einer Frage: Titel, sonst Fragetext, ohne beide (oder leer) „Frage“. */
  questionName: (title?: string, text?: string) => title || text || 'Frage',
  /** Eine Beschriftung vor ihrem Wert, nur für Vorleser. */
  labelled: (label: string) => `${label}:`,
  page: 'Seite des Agenten',
  pageLoading: 'Wird geladen …',
  pageUnavailable: 'Seite nicht verfügbar',
  elsewhere: 'In anderem Fenster',
  reopen: 'Hier öffnen',
  /** Die Seite konnte nicht öffnen: noch einmal versuchen. */
  reload: 'Erneut laden',
  preview: 'Antwortvorschau',
  /** Klappt die technischen Daten der Antwortvorschau auf. */
  showPreview: 'Vorschau',
  technical: 'Technische Daten',
  /** Der Adressat der Antwort: die Session, ohne bekannte Session Claude. */
  recipient: (name?: string) => `An ${name || 'Claude'}`,
  /** Das Kürzel der Hauptaktion, je System. */
  mainKey: { mac: 'Cmd+Enter', other: 'Strg+Enter' },
  noSelection: 'Keine Auswahl',
  /** Die gesendete Antwort mit ihrer Zustellung. */
  sentAnswer: (answer: string, delivery: string) => (answer ? `${answer} · ${delivery}` : delivery),
  send: 'Senden',
  decline: 'Ablehnen',
  own: 'Eigene Antwort',
  later: 'Später',
  /** Die Folgeaktion, die die Seite vorschlägt. */
  request: 'Anfrage',
  confirm: 'Bestätigen',
  /** Ein Feld der Anfrage mit seinem Wert. */
  field: (name: string, value: string) => `${name}: ${value}`,
  /** Teile einer Vorschau hintereinander. */
  listed: (parts: readonly string[]) => parts.join(' · '),
  sendOwn: 'Eigene Antwort senden',
  cancel: 'Abbrechen',
  sent: 'Gesendet',
  notSent: 'Nicht gesendet',
  outdated: 'Veraltet',
  /** Nicht gesendet, mit dem Grund als Wort. */
  notSentBecause: (reason: string) => `Nicht gesendet · ${reason}`
}

export type InteractionMessages = typeof interactions
