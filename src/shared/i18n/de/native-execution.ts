export const nativeExecution = {
  exploration: (count: number) => (count === 1 ? '1 Abfrage im Projekt' : count + ' Abfragen im Projekt'),
  progress: (done: number, total: number) => done + ' von ' + total,
  recovered: 'Auftrag abgeschlossen · Zuvor fehlgeschlagene Befehle waren beim Wiederholen erfolgreich.',
  search: 'Suche',
  copy: 'Ausgabe kopieren',
  elapsed: (seconds: string) => seconds + ' s',
  open: 'Datei öffnen',
  awaiting: 'Warte auf Ausgabe …',
  /** Codeverlauf (native-agent-sessions/48): Gruppe, Zeile, Diff und Sprung in das Review. */
  changes: (count: number) => (count === 1 ? '1 Datei geändert' : count + ' Dateien geändert'),
  line: (line: number) => 'Zeile ' + line,
  reviewLine: (line: number) => 'Zeile ' + line + ' prüfen',
  copyDiff: 'Diff kopieren'
}
