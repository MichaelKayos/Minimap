/** Größe eines Terminals in Zeichen. */
export interface TerminalSize {
  cols: number
  rows: number
}

/**
 * Ausgabe aus dem Terminal, in dem `claude --bg` beim Start einer neuen
 * Session eine Bestätigung verlangt. `requestId` ist die des Starts.
 */
export interface StartTerminalData {
  requestId: number
  data: string
}

/** Ausgabe aus dem Terminal einer Session. */
export interface TerminalData {
  sessionId: string
  data: string
}

/**
 * Exit-Code, wenn die Verbindung zum Terminal abbrach, nicht `claude attach`
 * selbst endete: Der Prozess, der die Terminals hält, ist abgestürzt. Die
 * Session läuft weiter.
 */
export const CONNECTION_LOST_EXIT_CODE = -1000

/** Nach einem Signal meldet node-pty den Code 0. Gezählt wird wie in der Shell. */
export function exitCodeOf(exit: { exitCode: number; signal?: number | undefined }): number {
  return exit.signal ? 128 + exit.signal : exit.exitCode
}

/**
 * Wie ein Prozess in einem Pseudoterminal endete, als Fakten (Port „PTY“,
 * `src/main/ports/pty.ts`). Den Text dazu für das Terminal baut
 * `terminalNotice` (`terminal-notice.ts`).
 */
export type PtyExit =
  /** `beforeOutput`: vor der ersten Ausgabe des Programms; `killed`: die App hat es beendet. */
  | { kind: 'exited'; code: number; signal?: number; beforeOutput: boolean; killed: boolean }
  /** Die PTY ließ sich nicht anlegen. */
  | { kind: 'open-failed'; error: string }
  /** Das Terminal stand nicht in der Zeit; der Helfer gilt als hängend. */
  | { kind: 'start-timeout' }
  /** Der Helfer oder die Laufzeit, die die PTY hält, ist weg. */
  | { kind: 'host-lost' }

/** Das Terminal einer Session hat keinen `attach`-Prozess mehr. */
export interface TerminalExit {
  sessionId: string
  exitCode: number
  /** Die App hat es selbst beendet, weil sie die Session beendet. */
  stopping?: boolean
}

/** Der Hauptprozess fragt, was das Terminal einer Session gerade zeigt. */
export interface TerminalScreenRequest {
  requestId: number
  sessionId: string
}

/** Eine Zeile auf dem Bildschirm eines Terminals. */
export interface ScreenRow {
  text: string
  /** Dieselbe Zeile, schwach Gedrucktes durch Leerzeichen ersetzt. */
  solid: string
}

/** Was ein Terminal gerade zeigt, ohne Verlauf. */
export interface TerminalScreen {
  rows: ScreenRow[]
  /** Zeile und Spalte der Schreibmarke, von 0 an. */
  cursorRow: number
  cursorColumn: number
}
