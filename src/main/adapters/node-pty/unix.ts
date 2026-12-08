/**
 * PTY unter macOS und Linux: node-pty im Hauptprozess. hangup ist SIGHUP,
 * terminate SIGTERM, force SIGKILL. Ein Prozess, den node-pty angelegt hat,
 * läuft schon: `started` ist sofort `true`.
 */
import { spawn as spawnNodePty, type IPty, type IPtyForkOptions } from 'node-pty'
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
      return ptyHandle(pty, {
        started: Promise.resolve(true),
        kill: (mode) => pty.kill(UNIX_SIGNALS[mode]),
        exitOf: ({ exitCode, signal }, facts) => ({
          kind: 'exited',
          code: exitCode,
          ...(signal ? { signal } : {}),
          ...facts
        }),
        log
      })
    },
    warmUp() {},
    waitsForExitsOnQuit: false,
    shutdown() {}
  }
}
