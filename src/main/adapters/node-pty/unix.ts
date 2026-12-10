/**
 * PTY unter macOS und Linux: node-pty im Hauptprozess. hangup ist SIGHUP,
 * terminate SIGTERM, force SIGKILL. Ein Prozess, den node-pty angelegt hat,
 * läuft schon: `started` ist sofort `true`. Die Ausgabe ist gebündelt wie
 * unter Windows (`outputBatcher`).
 *
 * Der ganze Prozessbaum (terminal/25, ADR 0018): Vor dem ersten Beenden merkt
 * sich der Adapter die Prozessgruppen der Sitzung (`session-groups.ts`), dann
 * geht das Signal an die Shell, und nach `SESSION_KILL_AFTER_MS` bekommt jede
 * Gruppe SIGKILL, auch wenn die Shell schon geendet hat; `force` tut das sofort.
 * `shutdown` merkt sich die Gruppen jedes lebenden Terminals, schickt der Shell
 * SIGHUP und jeder Gruppe gleich danach SIGKILL, und beendet das Terminal mit
 * `host-lost`. Endet ein Terminal von selbst, bleibt, was es gestartet hat.
 *
 * Die Prozesse unter einem Terminal nennt `ps` (`process-list.ts`, terminal/49).
 */
import { spawn as spawnNodePty, type IPty, type IPtyForkOptions } from 'node-pty'
import { OUTPUT_BATCH_MS, outputBatcher } from '../../../shared/terminal/terminal-output'
import type { Logger } from '../../ports/logger'
import type { PtyPort } from '../../ports/pty'
import { openFailedPty, ptyHandle, type KillMode } from './handle'
import { descendantsOf, listProcesses, sharedProcessList, type ListProcesses } from './process-list'
import { psSessionProcesses, type SessionProcesses } from './session-groups'

/** `pid` fehlt nur in Tests, die keinen Prozessbaum kennen; dann geht jedes Signal nur an die Shell. */
export type NodePtySpawn = (
  file: string,
  args: string[],
  options: IPtyForkOptions
) => Pick<IPty, 'write' | 'resize' | 'pause' | 'resume' | 'kill' | 'onData' | 'onExit'> & { readonly pid?: number }

const UNIX_SIGNALS: Record<KillMode, string> = {
  hangup: 'SIGHUP',
  terminate: 'SIGTERM',
  force: 'SIGKILL'
}

/** So lange nach dem ersten Beenden durch die App endet die ganze Sitzung hart (Plan Shell, Entscheidung 15). */
export const SESSION_KILL_AFTER_MS = 1_000

type RawExit = Parameters<Parameters<IPty['onExit']>[0]>[0]

/** Das Beenden der Sitzung eines Terminals. */
interface SessionEnding {
  kill(mode: KillMode): void
  /** Beim Beenden der App: Gruppen merken, SIGHUP an die Shell, sofort SIGKILL an jede Gruppe. */
  now(): void
}

function sessionEnding(
  leader: number,
  processes: SessionProcesses,
  signal: (name: string) => void,
  done: (self: SessionEnding) => void
): SessionEnding {
  let groups: readonly number[] | undefined
  let snapshot: Promise<void> | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let swept = false
  const sweep = (): void => {
    if (swept) return
    swept = true
    clearTimeout(timer)
    processes.kill(groups ?? [leader])
    done(self)
  }
  const self: SessionEnding = {
    kill(mode) {
      // Erst die Gruppen, dann das Signal: Nach dem Ende der Shell stehen sie nicht mehr fest.
      snapshot ??= processes.groups(leader).then((found) => void (groups ??= found))
      void snapshot.then(() => {
        if (swept) return
        signal(UNIX_SIGNALS[mode])
        if (mode === 'force') sweep()
        else timer ??= setTimeout(sweep, SESSION_KILL_AFTER_MS)
      })
    },
    now() {
      if (swept) return
      groups ??= processes.groupsNow(leader)
      signal('SIGHUP')
      sweep()
    }
  }
  return self
}

export function unixPty(
  log: Logger,
  spawn: NodePtySpawn = spawnNodePty,
  processes: SessionProcesses = psSessionProcesses(),
  list: ListProcesses = listProcesses
): PtyPort {
  /** Die lebenden Terminals, je mit dem, was `shutdown` für sie tut. */
  const live = new Set<() => void>()
  /** Sitzungen, die nach dem Beenden noch auf ihr hartes Ende warten, auch wenn das Terminal schon geendet hat. */
  const ending = new Set<SessionEnding>()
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
      const signal = (name: string): void => {
        try {
          pty.kill(name)
        } catch (error) {
          // Die Shell kann gerade geendet haben.
          log.error('Terminal beenden', error)
        }
      }
      const session =
        pty.pid === undefined ? undefined : sessionEnding(pty.pid, processes, signal, (self) => ending.delete(self))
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
          kill(mode) {
            if (!session) return pty.kill(UNIX_SIGNALS[mode])
            ending.add(session)
            session.kill(mode)
          },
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
        if (session) {
          ending.delete(session)
          session.now()
        } else handle.kill('hangup')
        end({ kind: 'host-lost' })
      }
      live.add(stop)
      handle.onExit(() => live.delete(stop))
      return handle
    },
    warmUp() {},
    waitsForExitsOnQuit: true,
    shutdown() {
      for (const stop of [...live]) stop()
      for (const session of [...ending]) session.now()
    }
  }
}
