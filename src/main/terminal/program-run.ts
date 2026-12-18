/**
 * Ein Programm in einer PTY ohne den Lebenszyklus der Terminals (terminal/76,
 * ADR 0026 Q40): das sichtbare `git` der Git-Leiste (`git/visible-git.ts`) und
 * der Dev-Server der Vorschau (`browser/dev-server.ts`). Sie gehören keiner
 * Session und keinem Terminal-Bereich; wem sie gehören und wann sie enden,
 * entscheidet ihr Baustein (die Seite der Git-Aktion, der Bereich der Vorschau).
 *
 * `write`, `resize` und `kill` eines `PtyHandle` stehen nur in src/main/terminal
 * (Lint `ptyHandleControl`). Ein solches Programm geht darum über diesen Lauf und
 * nicht am Weg der Terminals vorbei: So bleibt jede Stelle, die in eine PTY
 * schreibt, ihre Größe ändert oder sie beendet, in diesem Ordner.
 */
import type { PtyHandle, PtyPort, PtySpawnRequest } from '../ports/pty'

/** Ein gestartetes Programm; Zusagen wie am Port (`PtyHandle` in ports/pty.ts). */
export interface ProgramRun {
  readonly started: PtyHandle['started']
  /** Was der Nutzer tippt; nach dem Ende ohne Wirkung. */
  input(data: string): void
  /** Wirft nie. */
  resize(cols: number, rows: number): void
  /** Beendet das Programm samt dem, was `tree` beim Start nennt (ADR 0018). */
  stop(mode: Parameters<PtyHandle['kill']>[0]): void
  onData: PtyHandle['onData']
  onExit: PtyHandle['onExit']
}

/** Startet `request` als Programm ohne Lebenszyklus. `spawn` wirft nie (Zusage des Ports). */
export function startProgram(pty: Pick<PtyPort, 'spawn'>, request: PtySpawnRequest): ProgramRun {
  const handle = pty.spawn(request)
  return {
    started: handle.started,
    input: (data) => handle.write(data),
    resize: (cols, rows) => handle.resize(cols, rows),
    stop: (mode) => handle.kill(mode),
    onData: (listener) => handle.onData(listener),
    onExit: (listener) => handle.onExit(listener)
  }
}
