/**
 * Zusammenfassung einer Fragerunde und ihre Übernahme in ein Projektdokument (agent-driven-interactions/16, 38,
 * Q45): Gruppen der Zusammenfassung, Wörter des geschriebenen Abschnitts und die Änderungsvorschau. Status immer als
 * Wort.
 */
import type { DocumentKind } from '../../interactions/document-target'
import type { SummaryGroup } from '../../interactions/quick/grilling-summary'

const groups = {
  assumed: 'Annahmen',
  deviated: 'Abweichungen',
  decided: 'Entschieden',
  open: 'Offene Punkte'
} satisfies Record<SummaryGroup, string>

export const interactionAdoption = {
  summary: 'Zusammenfassung',
  groups,
  /** Der Abschnitt im Dokument; nur Text, den die App selbst schreibt. */
  record: {
    heading: 'Fragerunde',
    groups,
    own: (text: string) => `Eigene Antwort: ${text}`,
    recommended: (label: string) => `Empfehlung: ${label}`,
    comment: (text: string) => `Kommentar: ${text}`
  },
  recommended: (label: string) => `Empfehlung: ${label}`,
  /** Die Art des Ziels (Ticket 38) als Name vor seinem Pfad. */
  kinds: {
    spec: 'Spezifikation',
    ticket: 'Ticket',
    adr: 'ADR',
    config: 'Konfiguration',
    decision_log: 'Entscheidungsprotokoll'
  } satisfies Record<DocumentKind, string>,
  /** Die Fassung der Frage, aus deren Antwort die Vorschau stammt; bei einer neuen Datei mit diesem Wort. */
  draft: (version: number) => `Aus Version ${version}`,
  draftNew: (version: number) => `Aus Version ${version} · Neue Datei`,
  review: 'Übernahme prüfen',
  loading: 'Änderung wird berechnet',
  diff: (path: string) => `Geplante Änderung an ${path}`,
  confirm: 'Übernehmen',
  cancel: 'Abbrechen',
  adopted: 'Übernommen',
  unchanged: 'Bereits übernommen',
  changed: 'Datei geändert, Vorschau neu berechnet',
  /** Warum die Vorschau oder das Schreiben nicht ging, je Grund. */
  failed: {
    unauthorized: 'Ziel außerhalb des Projekts',
    unsupported: 'Ziel ist kein Textdokument',
    unavailable: 'Datei nicht erreichbar',
    conflict: 'Frage geändert',
    other: 'Übernahme nicht möglich'
  }
}

export type InteractionAdoptionMessages = typeof interactionAdoption
