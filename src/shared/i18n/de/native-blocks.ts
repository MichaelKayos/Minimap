import { nativeMedia } from './native-media'

/** Inhaltsblöcke im nativen Verlauf (native-agent-sessions/46): Art, Status und Rückfall als Wort. */
export const nativeBlocks = {
  kind: {
    markdown: 'Text',
    code: 'Code',
    math: 'Formel',
    diagram: 'Diagramm',
    interaction: 'Interaktion',
    data: 'Daten',
    media: 'Medium',
    unsupported: 'Nicht unterstützter Inhalt'
  },
  status: {
    streaming: 'Wird übertragen',
    failed: 'Fehlgeschlagen',
    interrupted: 'Abgebrochen',
    incomplete: 'Unvollständig'
  },
  source: 'Quelltext',
  /** Datensicht (native-agent-sessions/49): Tabelle, Diagramm, Beleg und Export. */
  data: {
    view: 'Ansicht',
    table: 'Tabelle',
    chart: 'Diagramm',
    missing: 'Kein Wert',
    more: 'Weitere Zeilen anzeigen',
    origin: 'Herkunft',
    noSource: 'Keine Quelle genannt',
    source: 'Quelle',
    revision: 'Revision',
    evidence: 'Beleg',
    assigned: 'Quelle zugeordnet',
    assignedShort: 'Zugeordnet',
    uncheckedShort: 'Ungeprüft',
    unchecked: {
      'missing-source': 'Ungeprüft · Quelle fehlt',
      'unknown-revision': 'Ungeprüft · Revision unbekannt',
      'other-revision': 'Ungeprüft · andere Revision'
    },
    excerpt: (text: string) => `„${text}“`,
    reference: 'Als Bezug übernehmen',
    export: 'CSV exportieren',
    download: 'CSV speichern',
    cancel: 'Abbrechen',
    scope: (shown: number, total: number, columns: number) => `${shown} von ${total} Zeilen · ${columns} Spalten`
  },
  media: nativeMedia
}
