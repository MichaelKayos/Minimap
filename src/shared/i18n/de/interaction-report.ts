/** Der Baustein `report` (agent-driven-interactions/30): Befunde, Belege und Prüfungen, Status immer als Wort. */
export const interactionReport = {
  revision: (revision: string) => `Stand ${revision}`,
  evidenceRevision: (revision: string) => `Beleg aus ${revision}`,
  counts: (evidenced: number, open: number) => `${evidenced} belegt · ${open} offen`,
  filter: 'Filter',
  filters: { all: 'Alle', evidenced: 'Belegt', open: 'Offen' },
  view: 'Ansicht',
  table: 'Tabelle',
  chart: 'Diagramm',
  findings: 'Befunde',
  finding: 'Befund',
  evidence: 'Beleg',
  source: 'Quelle',
  noSource: 'Keine Quelle',
  noneShown: 'Keine Befunde',
  /** Der Zustand eines Belegs; nur `evidenced` heißt belegt. */
  state: {
    evidenced: 'Belegt',
    checking: 'Wird geprüft',
    stale: 'Veraltet',
    missing: 'Quelle fehlt',
    unverifiable: 'Nicht prüfbar',
    unchecked: 'Ungeprüft'
  },
  location: (path: string, line: number | undefined) => (line === undefined ? path : `${path} · Zeile ${line}`),
  excerpt: 'Ausschnitt',
  impact: 'Wirkung',
  uncertainty: 'Unsicherheit',
  next: 'Nächster Schritt',
  openSource: 'Stelle öffnen',
  /** Ein veralteter Beleg öffnet die Datei, wie sie heute ist, ohne die Zeile der alten Revision. */
  openCurrent: 'Heutigen Stand öffnen',
  notFound: 'Datei nicht in dieser Umgebung',
  openFailed: 'Stelle nicht geöffnet',
  checks: 'Prüfungen',
  checked: (checked: number, total: number) => `${checked} von ${total} Anforderungen geprüft`,
  requirement: 'Anforderung',
  test: 'Test',
  result: 'Ergebnis',
  status: 'Status',
  noTest: 'Kein Test',
  /** Ergebnis eines Tests; ohne Test oder Ergebnis nie „bestanden“. */
  checkState: {
    passed: 'Bestanden',
    failed: 'Fehlgeschlagen',
    skipped: 'Übersprungen',
    not_run: 'Nicht gelaufen',
    untested: 'Kein Test'
  },
  requirementState: { checked: 'Geprüft', unchecked: 'Ungeprüft' },
  /** Vergleich zweier Stände (Ticket 31): je Befund genau ein Zustand, der Prüfumfang je Unterschied. */
  compare: {
    title: 'Vergleich',
    with: 'Vergleichen mit',
    none: 'Keine frühere Fassung',
    version: (version: number) => `Version ${version}`,
    loading: 'Vergleich wird berechnet',
    states: (earlier: string, later: string) => `${earlier} → ${later}`,
    state: {
      new: 'Neu',
      unchanged: 'Unverändert',
      fixed: 'Nachweislich behoben',
      not_reproducible: 'Nicht mehr nachweisbar',
      not_rechecked: 'Nicht erneut geprüft'
    },
    revised: 'Überarbeitet',
    provenBy: (check: string) => `Belegt durch ${check}`,
    sameScope: 'Gleicher Prüfumfang',
    scope: {
      earlierOnly: 'Nur im früheren Stand geprüft',
      laterOnly: 'Nur im neuen Stand geprüft',
      ranEarlierOnly: 'Test lief nur im früheren Stand',
      ranLaterOnly: 'Test lief nur im neuen Stand'
    },
    failed: 'Vergleich nicht möglich'
  },
  /** Auswahl für den Folgeauftrag (Ticket 31): Auswahl und Anmerkung gehören zum Befund, nicht zum Filter. */
  pick: 'Für Ticket wählen',
  note: 'Anmerkung',
  shareNote: 'Anmerkung ins Ticket',
  picked: (count: number, hidden: number) =>
    hidden === 0 ? `${count} gewählt` : `${count} gewählt · ${hidden} ausgeblendet`,
  ticket: 'Folgeauftrag',
  ticketReview: 'Ticketentwurf prüfen',
  ticketNone: 'Kein Befund gewählt',
  /** Der Abschnitt im Ticket; nur Text, den die App selbst schreibt. */
  record: {
    heading: (title: string) => `Folgeauftrag aus Bericht „${title}“`,
    origin: (version: number, revision: string) => `Aus Version ${version}, Stand ${revision}`,
    revision: (revision: string) => `Stand ${revision}`,
    source: (source: string) => `Quelle: ${source}`,
    unverified: 'Ungeprüft, ohne Beleg',
    next: (text: string) => `Nächster Schritt: ${text}`,
    note: (text: string) => `Anmerkung: ${text}`
  }
}

export type InteractionReportMessages = typeof interactionReport
