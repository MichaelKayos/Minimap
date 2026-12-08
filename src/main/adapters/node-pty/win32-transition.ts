/**
 * Übergang (bis technik/69): Windows hängt mit dem PTY-Helfer aus
 * `windows-pty.ts` am selben Port. hangup und terminate sind dort das erste
 * `kill()` (schließt die Pseudokonsole), force das zweite (beendet den Prozess).
 * Ein drittes gibt es nie: Ein zweites Schließen lässt node-pty mit dem
 * mitgelieferten ConPTY abstürzen (#983).
 *
 * Fehlertexte schreibt der Helfer vorerst weiter in die Ausgabe; `open-failed`
 * und `start-timeout` kommen erst mit technik/69 als eigene Exits.
 */
import type { IPtyForkOptions } from 'node-pty'
import { CONNECTION_LOST_EXIT_CODE } from '../../../shared/terminal'
import type { Logger } from '../../ports/logger'
import type { PtyHandle, PtyPort } from '../../ports/pty'
import { ptyHandle, type RawExit } from './handle'

/** Ein Terminal im Helfer, wie `spawnWindowsPty` es liefert. */
export interface HelperPty {
  /** true, sobald es steht; false, wenn es vorher endete. */
  ready: Promise<boolean>
  write(data: string): void
  resize(cols: number, rows: number): void
  /** Das erste Mal schließt die Pseudokonsole, jedes weitere beendet den Prozess. */
  kill(): void
  onData(listener: (data: string) => void): ReturnType<PtyHandle['onData']>
  onExit(listener: (exit: RawExit) => void): ReturnType<PtyHandle['onData']>
}

export type HelperSpawner = (file: string, args: string[], options: IPtyForkOptions) => HelperPty

export interface WindowsPtyHelper {
  spawn: HelperSpawner
  start(): void
  stop(): void
}

export function windowsTransitionPty(helper: WindowsPtyHelper, log: Logger): PtyPort {
  return {
    spawn(request) {
      const pty = helper.spawn(request.file, [...request.args], {
        name: 'xterm-256color',
        cols: request.cols,
        rows: request.rows,
        cwd: request.cwd,
        env: request.env
      })
      let closed = false
      const close = (): void => {
        if (closed) return
        closed = true
        pty.kill()
      }
      return ptyHandle(pty, {
        started: pty.ready,
        kill(mode) {
          close()
          if (mode === 'force') pty.kill()
        },
        exitOf: ({ exitCode, signal }, facts) =>
          exitCode === CONNECTION_LOST_EXIT_CODE
            ? { kind: 'host-lost' }
            : { kind: 'exited', code: exitCode, ...(signal ? { signal } : {}), ...facts },
        log
      })
    },
    warmUp: () => helper.start(),
    waitsForExitsOnQuit: true,
    shutdown: () => helper.stop()
  }
}
