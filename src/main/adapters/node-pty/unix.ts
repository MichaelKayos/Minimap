/**
 * PTY unter macOS und Linux: node-pty im Hauptprozess. hangup ist SIGHUP,
 * terminate SIGTERM an den Prozess des Terminals; force beendet seine ganze
 * Sitzung (`endSession` in `session.ts`). Ein Prozess, den node-pty angelegt hat,
 * läuft schon: `started` ist sofort `true`. Die Ausgabe ist gebündelt wie
 * unter Windows (`outputBatcher`). `shutdown` beendet jede Sitzung, die noch
 * lebt, bei `beginQuit` lebte oder deren force noch läuft, sofort hart
 * (`killSessionsNow`) und jedes lebende Terminal mit `host-lost`.
 */
import { spawn as spawnNodePty, type IPty, type IPtyForkOptions } from 'node-pty'
import { OUTPUT_BATCH_MS, outputBatcher } from '../../../shared/terminal/terminal-output'
import type { Logger } from '../../ports/logger'
import type { PtyPort } from '../../ports/pty'
import { openFailedPty, ptyHandle, type KillMode } from './handle'
import {
  endSession,
  killSessionsNow,
  rememberMembers,
  systemProcesses,
  type OwedSession,
  type SessionProcesses
} from './session'

export type NodePtySpawn = (
  file: string,
  args: string[],
  options: IPtyForkOptions
) => Pick<IPty, 'pid' | 'write' | 'resize' | 'kill' | 'onData' | 'onExit'>

const UNIX_SIGNALS: Record<Exclude<KillMode, 'force'>, string> = {
  hangup: 'SIGHUP',
  terminate: 'SIGTERM'
}

/** Was die Sitzung beim harten Beenden braucht; im Test ersetzbar. */
interface SessionEnvironment {
  processes: SessionProcesses
  wait(ms: number): Promise<void>
}

const realWait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))

type RawExit = Parameters<Parameters<IPty['onExit']>[0]>[0]

export function unixPty(
  log: Logger,
  spawn: NodePtySpawn = spawnNodePty,
  session: SessionEnvironment = { processes: systemProcesses(log), wait: realWait }
): PtyPort {
  const killLeader = (pty: ReturnType<NodePtySpawn>): void => {
    try {
      pty.kill('SIGKILL')
    } catch (error) {
      log.error('Terminal beenden', error)
    }
  }
  /**
   * Die Sitzungen, die `shutdown` noch hart beenden muss: die lebender
   * Terminals, die, deren force noch läuft, und ab `beginQuit` jede, die da lebte.
   */
  const owed = new Set<OwedSession>()
  let quitting = false
  /** Das harte Beenden: die ganze Sitzung, auch nach dem Ende des Terminals zu Ende geführt. */
  const force = (pty: ReturnType<NodePtySpawn>, owing: OwedSession): void =>
    void endSession({
      leader: pty.pid,
      self: process.pid,
      killLeader: () => killLeader(pty),
      remember: (known) => void (owing.known = known),
      ...session
    })
      .catch((error: unknown) => log.error('Sitzung des Terminals beenden', error))
      .finally(() => owed.delete(owing))
  /** Die lebenden Terminals, je mit dem, was `shutdown` für sie tut. */
  const live = new Set<() => void>()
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
      const owing: OwedSession = { leader: pty.pid, living: true, known: new Set() }
      owed.add(owing)
      let forcing = false
      let forward: (text: string) => void = () => {}
      // Wie der Windows-Helfer (Feinschliff 08): viel Ausgabe auf einmal kommt als wenige Ereignisse.
      const batch = outputBatcher((text) => forward(text), OUTPUT_BATCH_MS)
      const { handle, end } = ptyHandle(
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
          kill(mode) {
            if (mode !== 'force') return pty.kill(UNIX_SIGNALS[mode])
            forcing = true
            force(pty, owing)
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
        killLeader(pty)
        end({ kind: 'host-lost' })
      }
      live.add(stop)
      handle.onExit(() => {
        live.delete(stop)
        owing.living = false
        if (!forcing && !quitting) owed.delete(owing)
      })
      return handle
    },
    warmUp() {},
    // Seit terminal/54: Das Beenden der App wartet auf die Enden (höchstens `quitWaitMs`).
    waitsForExitsOnQuit: true,
    beginQuit() {
      quitting = true
      if (owed.size) rememberMembers(owed, process.pid, session.processes)
    },
    shutdown() {
      if (owed.size) killSessionsNow([...owed], process.pid, session.processes)
      owed.clear()
      for (const stop of [...live]) stop()
    }
  }
}
