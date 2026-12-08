/**
 * Naht „PTY“: ein Prozess in einem Pseudoterminal, ohne node-pty und ohne
 * Electron. Umgesetzt in `adapters/node-pty/` (Unix direkt, Windows vorerst
 * über den Helfer in `windows-pty.ts`). Signatur aus dem Review, Abschnitt C
 * (`docs/review/tauri-readiness.md`).
 */

interface Disposable {
  dispose(): void
}

export interface PtySpawnRequest {
  file: string
  args: readonly string[]
  cwd: string
  env: Record<string, string>
  cols: number
  rows: number
}

export type PtyExit =
  | { kind: 'exited'; code: number; signal?: number; beforeOutput: boolean; killed: boolean }
  | { kind: 'open-failed'; error: string }
  | { kind: 'start-timeout' }
  /** Der Helfer oder die Laufzeit, die die PTY hält, ist weg. */
  | { kind: 'host-lost' }

export interface PtyHandle {
  /** true: läuft; false: nie gestartet. Erfüllt sich immer. */
  readonly started: Promise<boolean>
  /** Nach dem Ende ohne Wirkung. */
  write(data: string): void
  /** Wirft nie. */
  resize(cols: number, rows: number): void
  /**
   * hangup und terminate bitten den Prozess zu enden, force beendet ihn hart.
   * Der erste Aufruf je Art gilt, jeder weitere ist ohne Wirkung; force wartet
   * auf `started`.
   */
  kill(mode: 'hangup' | 'terminate' | 'force'): void
  /** Nur ganze Codepunkte; Stücke dürfen zusammengefasst sein. */
  onData(listener: (text: string) => void): Disposable
  /** Genau einmal, nach der letzten Ausgabe. */
  onExit(listener: (exit: PtyExit) => void): Disposable
}

export interface PtyPort {
  /**
   * Startet den Prozess. Lässt er sich gar nicht erst anlegen, darf das wie
   * bei node-pty sofort werfen; einen Handle gibt es dann nicht.
   */
  spawn(request: PtySpawnRequest): PtyHandle
  /** Bereitet vor, was das erste Terminal sonst abwarten müsste. */
  warmUp(): void
  /** Ob das Beenden der App auf das Ende der Terminals warten muss. */
  readonly waitsForExitsOnQuit: boolean
  shutdown(): void
}
