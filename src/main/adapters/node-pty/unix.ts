/**
 * PTY unter macOS und Linux: node-pty im Hauptprozess. hangup ist SIGHUP,
 * terminate SIGTERM, force SIGKILL. Ein Prozess, den node-pty angelegt hat,
 * läuft schon: `started` ist sofort `true`. Die Ausgabe ist gebündelt wie
 * unter Windows (`outputBatcher`, 5 ms).
 */
import { spawn as spawnNodePty, type IPty, type IPtyForkOptions } from 'node-pty'
import { outputBatcher } from '../../../shared/terminal-output'
import type { Logger } from '../../ports/logger'
import type { PtyPort } from '../../ports/pty'
import { ptyHandle, type KillMode } from './handle'

export type NodePtySpawn = (
  file: string,
  args: string[],
  options: IPtyForkOptions
) => Pick<IPty, 'write' | 'resize' | 'kill' | 'onData' | 'onExit'>

const UNIX_SIGNALS: Record<KillMode, string> = {
  hangup: 'SIGHUP',
  terminate: 'SIGTERM',
  force: 'SIGKILL'
}

/** Wie der Windows-Helfer (Feinschliff 08): viel Ausgabe auf einmal kommt als wenige Ereignisse. */
const BATCH_MS = 5

type RawExit = Parameters<Parameters<IPty['onExit']>[0]>[0]

export function unixPty(log: Logger, spawn: NodePtySpawn = spawnNodePty): PtyPort {
  return {
    spawn(request) {
      const pty = spawn(request.file, [...request.args], {
        name: 'xterm-256color',
        cols: request.cols,
        rows: request.rows,
        cwd: request.cwd,
        env: request.env
      })
      let forward: (text: string) => void = () => {}
      const batch = outputBatcher((text) => forward(text), BATCH_MS)
      return ptyHandle(
        {
          write: (data) => pty.write(data),
          resize: (cols, rows) => pty.resize(cols, rows),
          onData(listener) {
            forward = listener
            pty.onData((text) => batch.push(text))
          },
          onExit(listener: (exit: RawExit) => void) {
            pty.onExit((exit) => {
              // Das letzte Stück geht vor dem Ende.
              batch.end()
              listener(exit)
            })
          }
        },
        {
          started: Promise.resolve(true),
          kill: (mode) => pty.kill(UNIX_SIGNALS[mode]),
          exitOf: ({ exitCode, signal }, facts) => ({
            kind: 'exited',
            code: exitCode,
            ...(signal ? { signal } : {}),
            ...facts
          }),
          log
        }
      )
    },
    warmUp() {},
    waitsForExitsOnQuit: false,
    shutdown() {}
  }
}
