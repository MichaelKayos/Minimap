import type { Failure } from './failure'
import type { SessionId } from './brands'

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

/**
 * Ergebnis von `terminal.attach`. `attached: false`: ohne Fehler nicht
 * angehängt, weil ein anderes Fenster die Session offen, reserviert oder
 * fortgesetzt hat, oder die Seite beim Warten neu lud.
 */
export type AttachSessionResult = { ok: true; attached: boolean } | { ok: false; failure: Failure }

/** Die Verbindung des Fensters. Dieselbe Session kann nacheinander mehrere davon haben. */
export interface TerminalConnection {
  sessionId: SessionId
  connection?: string
}

/** Ausgabe aus dem Terminal einer Session. */
export interface TerminalData extends TerminalConnection {
  data: string
}

/** Nach einem Signal meldet node-pty den Code 0. Gezählt wird wie in der Shell. */
function exitCodeOf(exit: { exitCode: number; signal?: number | undefined }): number {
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
  /** Der Helfer ist weg. Bei `restartBlocked` wartet er auf „Neu verbinden“. */
  | { kind: 'host-lost'; restartBlocked?: true }

/**
 * Das Ende eines Prozesses als Zahl, für die Oberfläche und für Aufrufe über
 * Pipes: der Exit-Code; was nie lief oder dessen Verbindung abbrach, zählt als 1.
 */
export function exitCodeOfPty(exit: PtyExit): number {
  return exit.kind === 'exited' ? exitCodeOf({ exitCode: exit.code, signal: exit.signal }) : 1
}

/** Das Ende des Starts einer neuen Session in ihrem Terminal. `requestId` ist die des Starts. */
export interface StartTerminalExit {
  requestId: number
  exit: PtyExit
}

/**
 * Das Terminal einer Session hat keinen `attach`-Prozess mehr. `exit.kind`
 * `host-lost`: Der Prozess, der die Terminals hält, ist abgestürzt; die
 * Session läuft weiter. Den Hinweis dazu schreibt die Oberfläche (`terminalNotice`).
 */
export interface TerminalExit extends TerminalConnection {
  exit: PtyExit
  /** Die App hat es selbst beendet, weil sie die Session beendet. */
  stopping?: boolean
}

/** Der Hauptprozess fragt, was das Terminal einer Session gerade zeigt. */
export interface TerminalScreenRequest extends TerminalConnection {
  requestId: number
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

/** Ausgabe aus einer Shell (terminal/42); `shellId` ist die Nummer, die das Fenster vergab. */
export interface ShellData {
  shellId: string
  connection?: string
  phase: 'replay' | 'live'
  data: string
}

/** Das Ende einer Shell, die von selbst endete. */
export interface ShellExit {
  shellId: string
  connection?: string
  exit: PtyExit
}

/**
 * Das Ergebnis von „Neues Terminal“: welche Shell in welchem Ordner läuft, oder
 * warum keine startet (`no-environment`: Das Fenster zeigt keine Umgebung).
 */
export type ShellOpened = { ok: true; shell: string; folder: string } | { ok: false; reason: ShellRefusal }

/**
 * Warum keine Shell startet: `no-environment` (das Fenster zeigt keine Umgebung)
 * oder `no-folder` (der gewünschte Ordner ist kein Ordner in der Umgebung, terminal/46).
 * `cancelled`: Die Shell wurde geschlossen, bevor die Prüfung des Ordners fertig war.
 */
type ShellRefusal = 'no-environment' | 'no-folder' | 'cancelled'

/**
 * Eine Shell, die das Neuladen ihres Fensters überstand (terminal/48): Die
 * neue Seite zeigt sie wieder und öffnet sie mit `shell.open`. `ended`: Sie
 * endete von selbst; ihr Ende kommt beim Öffnen nach dem Puffer.
 */
export interface ShellKept {
  shellId: string
  shell: string
  folder: string
  ended: boolean
  /** Die Nummer gleicher Titel, die das Fenster vor dem Neuladen meldete (`shell.numbered`, Entscheidung 19). */
  number?: number
  /** Der letzte Titel (OSC 0 und 2), roh: Mit ihm gilt die Nummer für denselben Titel wie vorher. */
  title?: string
  /** Der vom Nutzer gewählte Name. */
  name?: string
}
