/** Abgeleitete Dokumente eines Arbeitsstands (M15, Ticket 64; D36, D37): Überblick, Zusammenfassung, redigiert. */
export const workContextDerivations = {
  tab: 'Ableitungen',
  heading: 'Abgeleitete Dokumente',
  create: 'Überblick erstellen',
  nothing: 'Keine Ableitungen',
  kinds: { overview: 'Lokaler Überblick', summary: 'Zusammenfassung', redacted: 'Redigiert' },
  states: {
    current: 'Aktuell',
    stale: 'Veraltet',
    locked: 'Gesperrt',
    unclear: 'Herkunft unklar',
    released: 'Freigegeben',
    unconfirmed: 'Gesperrt bis geprüft'
  },
  causes: {
    private: 'Quelle privat',
    revoked: 'Freigabe widerrufen',
    'not-exported': 'Nicht für Export',
    'source-missing': 'Quelle gelöscht',
    other: 'Kein Zugriff'
  },
  creators: { minimap: 'Minimap', user: 'Nutzer', agent: (agent: string) => agent },
  purposes: { read: 'Lesen', export: 'Export' },
  /** Quelle, Fassung und Zahl der Abschnitte je Quelle. */
  source: (revision: number, sections: number) =>
    `V${revision} · ${sections === 1 ? '1 Abschnitt' : `${sections} Abschnitte`}`,
  recreate: 'Neu erstellen',
  redact: 'Redigieren',
  saveRedacted: 'Redigiert sichern',
  release: 'Freigeben',
  confirmOrigin: 'Herkunft bestätigen',
  discard: 'Verwerfen',
  cancel: 'Abbrechen',
  text: 'Text',
  /** Die Zeile unter einem gekürzten Abschnitt des Überblicks. */
  more: (count: number) => `… ${count} weitere`
}
