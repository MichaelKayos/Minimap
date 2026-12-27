import type { Failure } from './failure'
import type { SessionId, TerminalId } from './brands'

/** Größe eines Terminals in Zeichen. */
export interface TerminalSize {
  cols: number
  rows: number
}

/**
 * Größe und Verbindung des Start-Terminals im Fenster (terminal/77): Mit der
 * Verbindung meldet der Kern es mit `terminal.opened`.
 */
export interface StartScreen {
  size: TerminalSize
  connection?: string | undefined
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

/**
 * Die Art eines Terminals (ADR 0026 Q37): `attach` (`claude attach` einer
 * Session), `direct` (die PTY ist der Agent einer Session, etwa Gemini),
 * `start` (Start-Terminal, `claude --bg`) und `shell` (auch Codex als Shell).
 */
export type TerminalKind = 'attach' | 'start' | 'direct' | 'shell'

/**
 * Der Kern hat für die Verbindung `connection` ein Terminal geöffnet oder
 * wieder verbunden (terminal/77). Er meldet es vor jeder Ausgabe dieser
 * Verbindung; ab dann kommen `data` und `exit` unter `terminalId`.
 */
export interface TerminalOpened {
  connection: string
  terminalId: TerminalId
  kind: TerminalKind
}

/** Was jedes Ereignis eines Terminals trägt: seine Kennung und die Verbindung, für die es gilt. */
interface TerminalEvent {
  terminalId: TerminalId
  connection?: string
}

/**
 * Ausgabe aus einem Terminal jeder Art. `replay`: der Puffer beim
 * Wiederverbinden (Shells und direkte Terminals, terminal/48, terminal/78), vor jeder Live-Ausgabe,
 * auch wenn er leer ist.
 */
export interface TerminalData extends TerminalEvent {
  phase: 'replay' | 'live'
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

/**
 * Das Ende eines Terminals jeder Art: Bei einer Session hat es keinen
 * `attach`-Prozess mehr, eine Shell oder ein Start endete. `exit.kind`
 * `host-lost`: Der Prozess, der die Terminals hält, ist abgestürzt; eine
 * Session läuft weiter. Den Hinweis dazu schreibt die Oberfläche (`terminalNotice`).
 */
export interface TerminalExit extends TerminalEvent {
  kind: TerminalKind
  exit: PtyExit
  /** Nur bei `attach` und `direct`: die Session des Terminals. */
  sessionId?: SessionId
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
  /** Direkter Anbieter im Terminal, ohne bestätigte externe Gesprächs-ID. */
  agent?: string
  shellId: string
  /** Die Kennung ihres Terminals (terminal/77). */
  terminalId: TerminalId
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
