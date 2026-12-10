/**
 * PTY unter macOS und Linux: node-pty im Hauptprozess. hangup ist SIGHUP,
 * terminate SIGTERM, force SIGKILL. Ein Prozess, den node-pty angelegt hat,
 * läuft schon: `started` ist sofort `true`. Die Ausgabe ist gebündelt wie
 * unter Windows (`outputBatcher`). `shutdown` schickt jedem lebenden Terminal
 * SIGHUP und beendet es mit `host-lost`. Die Prozesse unter einem Terminal
 * nennt `ps` (`process-list.ts`, terminal/49).
 */
import { spawn as spawnNodePty, type IPty, type IPtyForkOptions } from 'node-pty'
import { OUTPUT_BATCH_MS, outputBatcher } from '../../../shared/terminal/terminal-output'
import type { Logger } from '../../ports/logger'
import type { PtyPort } from '../../ports/pty'
import { openFailedPty, ptyHandle, type KillMode } from './handle'
import { descendantsOf, listProcesses, sharedProcessList, type ListProcesses } from './process-list'

export type NodePtySpawn = (
  file: string,
  args: string[],
  options: IPtyForkOptions
) => Pick<IPty, 'write' | 'resize' | 'pause' | 'resume' | 'kill' | 'onData' | 'onExit'> & Partial<Pick<IPty, 'pid'>>

const UNIX_SIGNALS: Record<KillMode, string> = {
  hangup: 'SIGHUP',
  terminate: 'SIGTERM',
  force: 'SIGKILL'
}

type RawExit = Parameters<Parameters<IPty['onExit']>[0]>[0]

export function unixPty(log: Logger, spawn: NodePtySpawn = spawnNodePty, list: ListProcesses = listProcesses): PtyPort {
  /** Die lebenden Terminals, je mit dem, was `shutdown` für sie tut. */
  const live = new Set<() => void>()
  /** Ein `ps` für alle Terminals, die zugleich fragen (terminal/49). */
  const processList = sharedProcessList(list)
  return {
    spawn(request) {
      let pty: ReturnType<NodePtySpawn>
      try {
        pty = spawn(request.file, [...request.args], {
          name: 'xterm-256color',
          cols: request.cols,
          rows: request.rows,
          cwd: request.cwd,
          env: request.env
        })
      } catch (error) {
        return openFailedPty(error, log)
      }
      let forward: (text: string) => void = () => {}
      // Wie der Windows-Helfer (Feinschliff 08): viel Ausgabe auf einmal kommt als wenige Ereignisse.
      const batch = outputBatcher((text) => forward(text), OUTPUT_BATCH_MS)
      const { handle, end } = ptyHandle(
        {
          write: (data) => pty.write(data),
          resize: (cols, rows) => pty.resize(cols, rows),
          pause: () => pty.pause(),
          resume: () => pty.resume(),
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
          async processes() {
            const pid = pty.pid
            if (!pid) return undefined
            const rows = await processList()
            return rows && descendantsOf(rows, pid)
          },
          exitOf: ({ exitCode, signal }, facts) => ({
            kind: 'exited',
            code: exitCode,
            ...(signal ? { signal } : {}),
            ...facts
          }),
          log
        }
      )
      const stop = (): void => {
        handle.kill('hangup')
        end({ kind: 'host-lost' })
      }
      live.add(stop)
      handle.onExit(() => live.delete(stop))
      return handle
    },
    warmUp() {},
    waitsForExitsOnQuit: false,
    shutdown() {
      for (const stop of [...live]) stop()
    }
  }
}
