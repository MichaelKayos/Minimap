export const workspaceTrustTerminalPrefix = 'workspace-trust:'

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

/** Das Terminal einer Session hat keinen `attach`-Prozess mehr. */
export interface TerminalExit {
  sessionId: string
  exitCode: number
  /** Die App hat es selbst beendet, weil sie die Session beendet. */
  stopping?: boolean
}
