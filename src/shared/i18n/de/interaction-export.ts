/** Export einer Interaktion als HTML, PDF, PNG oder JSON (agent-driven-interactions/24; Q40). */
import type { ExportFormat, ExportReason, OfflineLimit } from '../../interactions/export/document'

export const interactionExport = {
  open: 'Exportieren',
  title: 'Exportieren',
  close: 'Schließen',
  loading: 'Wird gelesen …',
  versionLabel: 'Version',
  version: (version: number, current: boolean) => (current ? `Version ${version} · gezeigt` : `Version ${version}`),
  formatLabel: 'Format',
  formats: { html: 'HTML', pdf: 'PDF', png: 'PNG', json: 'JSON', svg: 'SVG', model: 'Modell-JSON' } satisfies Record<
    ExportFormat,
    string
  >,
  includeLabel: 'Mitnehmen',
  include: { answers: 'Antworten', quizKey: 'Lösungsschlüssel', quizAttempts: 'Quizversuche' },
  limitsLabel: 'Ohne App',
  limits: {
    static_view: 'Statische Ansicht',
    no_network: 'Ohne Netzaufrufe',
    no_files: 'Ohne Projektdateien',
    no_script: 'Ohne Skripte'
  } satisfies Record<OfflineLimit, string>,
  active: 'Aktiver Inhalt',
  activeWithheld: 'Code nicht enthalten',
  cancel: 'Abbrechen',
  start: 'Exportieren',
  status: { written: 'Exportiert', cancelled: 'Abgebrochen' },
  failed: {
    unavailable: 'Nicht geschrieben',
    unsupported: 'Format nicht verfügbar',
    invalid_input: 'Version nicht mehr vorhanden',
    unauthorized: 'Nicht erlaubt',
    denied: 'Kein Schreibrecht',
    too_large: 'Zu groß für dieses Format'
  } satisfies Record<ExportReason, string>,
  /** Die Wörter in der exportierten Datei selbst. */
  document: {
    lang: 'de',
    content: 'Inhalt',
    answers: 'Antworten',
    quizAttempts: 'Quizversuche',
    quizResults: 'Geteilte Ergebnisse',
    exportedAt: 'Exportiert',
    savedAt: 'Gespeichert',
    earlier: 'Frühere Version'
  }
}

export type InteractionExportMessages = typeof interactionExport
