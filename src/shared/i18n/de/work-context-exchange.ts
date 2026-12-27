/** Austauschfassung eines Arbeitsstands als Markdown (M15, Ticket 67; D15, D26, D29). */
export const workContextExchange = {
  tab: 'Markdown',
  heading: 'Austauschfassung',
  target: 'Arbeitskopie',
  noTarget: 'Keine Arbeitskopie zugeordnet',
  /** Pflichthinweis vor dem Export (D29). */
  sections: 'Abschnitte',
  derivations: 'Ableitungen',
  withheld: (privateCount: number, notExported: number) =>
    `Ausgeschlossen · ${privateCount} privat · ${notExported} ohne Exportfreigabe`,
  masked: (credentials: number, paths: number) =>
    `Einträge ausgeschlossen · ${credentials} mit Zugangsdaten · ${paths} mit internem Pfad`,
  refused: (count: number) => (count === 1 ? '1 Ableitung gesperrt' : `${count} Ableitungen gesperrt`),
  check: 'Export prüfen',
  write: 'Datei schreiben',
  cancel: 'Abbrechen',
  differences: (count: number) => (count === 1 ? '1 Unterschied' : `${count} Unterschiede`),
  states: {
    new: 'Neue Datei',
    update: 'Änderungen',
    same: 'Unverändert',
    protected: 'Geschützt',
    reconcile: 'Abgleich nötig'
  },
  causes: {
    foreign: 'Fremde Datei · erst abgleichen',
    changed: 'Außerhalb geändert · erst abgleichen',
    uncertain: 'Ausgang ungewiss · erst abgleichen',
    link: 'Ziel ist ein Verweis'
  },
  changes: { added: 'Neu', changed: 'Geändert', same: 'Unverändert', removed: 'Wird entfernt' },
  title: 'Titel',
  hidden: 'Inhalt verborgen',
  unnamed: 'Nicht mehr freigegeben',
  technicalId: 'Technische Kennung',
  file: 'Datei',
  next: 'Neu',
  outcomes: {
    written: (path: string) => `Geschrieben · ${path}`,
    uncertain: 'Ausgang ungewiss · erneut prüfen',
    failed: 'Nicht geschrieben',
    stopped: {
      target: 'Abgebrochen · Ziel geändert',
      file: 'Abgebrochen · Datei geändert',
      content: 'Abgebrochen · Inhalt oder Rechte geändert',
      protected: 'Abgebrochen · Datei geschützt',
      undecided: 'Abgebrochen · Entscheidung offen',
      withdraw: 'Abgebrochen · Entfernen nicht bestätigt'
    }
  },
  /** Abgleich in beide Richtungen (Ticket 68; D44). */
  reconcile: {
    importCheck: 'Import prüfen',
    /** Angebot nach einer Änderung der Datei von außen (S-41). */
    offer: 'Änderungen übernehmen',
    importConfirm: 'Import bestätigen',
    states: {
      absent: 'Keine Datei',
      same: 'Nichts zu übernehmen',
      changes: 'Änderungen aus der Datei',
      manual: 'Manuelle Prüfung',
      protected: 'Geschützt'
    },
    manual: {
      format: 'Unbekanntes Format',
      'other-context': 'Datei eines anderen Stands',
      duplicate: 'Doppelte Kennungen',
      unmarked: 'Inhalt ohne Kennung',
      unknown: 'Unbekannte Kennungen'
    },
    unknownBase: 'Keine gemeinsame Basis',
    ignored: (count: number) =>
      count === 1 ? '1 zurückgehaltener Teil übergangen' : `${count} zurückgehaltene Teile übergangen`,
    changes: {
      added: 'Neu in der Datei',
      changed: 'In der Datei geändert',
      removed: 'In der Datei entfernt',
      conflict: 'Konflikt'
    },
    base: 'Gemeinsame Basis',
    baseUnknown: 'Basis unbekannt',
    local: 'Lokale Fassung',
    file: 'Dateifassung',
    combine: 'Kombinieren',
    combined: 'Kombination',
    absent: 'Nicht vorhanden',
    choices: (name: string) => `Ergebnis für ${name}`,
    open: (count: number) => (count === 1 ? '1 Entscheidung offen' : `${count} Entscheidungen offen`),
    decided: 'Alle entschieden',
    stale: 'Vorschau veraltet · erneut prüfen',
    withdraw: (count: number) =>
      count === 1
        ? '1 nicht mehr freigegebenen Abschnitt aus der Datei entfernen'
        : `${count} nicht mehr freigegebene Abschnitte aus der Datei entfernen`,
    outcomes: {
      imported: (conflicts: number) =>
        conflicts === 0
          ? 'Übernommen'
          : `Übernommen · ${conflicts} ${conflicts === 1 ? 'Konflikt' : 'Konflikte'} im Inhalt`,
      stopped: {
        target: 'Abgebrochen · Ziel geändert',
        file: 'Abgebrochen · Datei geändert',
        content: 'Abgebrochen · Inhalt oder Rechte geändert',
        undecided: 'Abgebrochen · Entscheidung offen',
        manual: 'Abgebrochen · manuelle Prüfung nötig'
      }
    }
  }
}
