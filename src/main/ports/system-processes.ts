/**
 * Port „Prozesse des Systems“ (systemmonitor/03): alle Prozesse des Rechners
 * mit Elternteil, Befehlszeile, CPU und Speicher, damit der Systemmonitor
 * Claude Code außerhalb von Minimap schätzen kann (`system-monitor/claude-code.ts`).
 *
 * Unter macOS und Linux dieselbe Abfrage von `ps`, aus der `tree('recent')`
 * die Prozesse der Terminals nennt (`adapters/node-pty/process-list.ts`): Wer
 * während einer Abfrage oder bis 1 s nach ihrem Start fragt, bekommt dieselbe
 * Antwort. Unter Windows gibt es keine Liste (`noSystemProcesses`).
 */
export interface SystemProcess {
  pid: number
  /** Der Elternteil; 0 oder 1, wenn er am System hängt. */
  ppid: number
  /** Die ganze Befehlszeile; leer, wenn das System sie nicht nennt. */
  command: string
  /** Prozent eines Kerns; fehlt, wenn das System ihn nicht nennt. */
  cpu?: number
  /** Belegter Arbeitsspeicher in Byte; fehlt, wenn das System ihn nicht nennt. */
  memory?: number
}

export interface SystemProcesses {
  /** Die Prozesse jetzt; `undefined`, wenn sie sich nicht lesen ließen. Wirft nie und erfüllt sich binnen 2 s. */
  list(): Promise<readonly SystemProcess[] | undefined>
}
