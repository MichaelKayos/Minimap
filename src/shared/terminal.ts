/** Größe eines Terminals in Zeichen. */
export interface TerminalSize {
  cols: number
  rows: number
}

/** Ausgabe aus dem Terminal einer Session. */
export interface TerminalData {
  sessionId: string
  data: string
}

/** Der `attach`-Prozess einer Session hat sich selbst beendet. */
export interface TerminalExit {
  sessionId: string
  exitCode: number
}
