/** Zustände, Randfälle und Hinweis des Clickdummys releases/releases-ansicht (Ticket 01). */
import type { EdgeCase } from '@clickdummy/kit'

/** Zustände mit ihrer Beschriftung im Panel; der erste gilt ohne Hash. */
export const states: Record<string, string> = {
  planung: 'Planungsfläche',
  ziehen: 'Feature mitten im Ziehen',
  aenderungen: 'Drei Änderungen gesammelt',
  diff: 'Diff vor dem Speichern',
  'neues-ticket': '„Neues Ticket …“ ohne Feature',
  'neues-release': '„Neues Release …“',
  release: 'Seite 0.1.0: Umfang und Risiken',
  freigabe: 'Seite 0.1.0: Freigabe',
  'pipeline-start': 'Seite 0.1.0: Pipeline vor dem Start',
  pipeline: 'Seite 0.1.0: Pipeline läuft',
  notes: 'Seite 0.1.0: Release Notes',
  veroeffentlichen: '„Veröffentlichen …“ mit offenen Tickets',
  abgeschlossen: 'Liste der abgeschlossenen Releases',
  veroeffentlicht: 'Seite 0.1.0-beta.7: Nachbeobachtung'
}

/** Randfälle; ihre Daten setzt `kontext.ts` beim ersten Lesen. */
export const edgeCases: Record<string, EdgeCase> = {
  leer: { label: 'Keine Releases' },
  ueberfaellig: { label: 'Zieldatum überschritten' },
  abgesagt: { label: 'Ein abgesagtes Release' },
  ungueltig: { label: 'Ungültige Datei' }
}

export const hint =
  'Karten aus dem Backlog auf eine Bahn ziehen oder über ⋯ einplanen; zwischen Bahnen ziehen verschiebt. ' +
  '„Speichern …“ zeigt den Diff. Die Version einer Bahn öffnet die Seite des Releases. ' +
  'Was die App schreiben würde, steht im Protokoll.'
