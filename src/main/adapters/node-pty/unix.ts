/**
 * PTY unter macOS und Linux: node-pty im Hauptprozess. hangup ist SIGHUP,
 * terminate SIGTERM, force SIGKILL. Ein Prozess, den node-pty angelegt hat,
 * läuft schon: `started` ist sofort `true`. Die Ausgabe ist gebündelt wie
 * unter Windows (`outputBatcher`).
 *
 * Der Prozessbaum (terminal/25, ADR 0018): Vor dem ersten Beenden nimmt der
 * Adapter eine Momentaufnahme von `ps` und rechnet daraus, was das harte Ende
 * trifft (`process-tree.ts`): bei einer Shell (`tree: 'session'`) jede
 * Prozessgruppe am Terminal, bei Session- und Start-Terminals
 * (`tree: 'descendants'`) nur die Nachkommen, die noch am Terminal hängen. Dann
 * geht das Signal an die Wurzel, und nach `SESSION_KILL_AFTER_MS` bekommt jedes
 * Ziel SIGKILL, auch wenn die Wurzel schon geendet hat; `force` tut das sofort.
 * Erst die Momentaufnahme, dann das Signal: Gemessen unter Linux (Docker,
 * 2026-12-10) endet eine Shell rund 5 ms nach SIGHUP, ein `ps` braucht rund
 * 7 ms; gestartet vor dem Signal, sah es das Terminal schon nicht mehr.
 * `shutdown` nimmt eine Momentaufnahme für alle Terminals, schickt jeder Wurzel
 * SIGHUP und jedem Ziel gleich danach SIGKILL, und beendet das Terminal mit
 * `host-lost`. Endet ein Terminal von selbst, bleibt, was es gestartet hat.
 *
 * Die Prozesse unter einem Terminal nennt `ps` mit Befehlszeile
 * (`process-list.ts`, terminal/49), dieselbe Rechnung wie für das Ende.
 */
import { spawn as spawnNodePty, type IPty, type IPtyForkOptions } from 'node-pty'
import { OUTPUT_BATCH_MS, outputBatcher } from '../../../shared/terminal/terminal-output'
import type { Logger } from '../../ports/logger'
import type { PtyPort, PtyProcessTree } from '../../ports/pty'
import { openFailedPty, ptyHandle, type KillMode } from './handle'
import { listProcesses, sharedProcessList, type ListProcesses } from './process-list'
import {
  killTargets,
  processesBelow,
  psProcesses,
  type KillTargets,
  type ProcessTable,
  type UnixProcesses
} from './process-tree'

/** `pid` fehlt nur in Tests, die keinen Prozessbaum kennen; dann geht jedes Signal nur an die Wurzel. */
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

/** So lange nach dem ersten Beenden durch die App endet der Baum hart (Plan Shell, Entscheidung 15). */
export const SESSION_KILL_AFTER_MS = 1_000

type RawExit = Parameters<Parameters<IPty['onExit']>[0]>[0]

/** Die Momentaufnahme beim Beenden der App: höchstens eine für alle Terminals. */
type TableNow = () => ProcessTable | undefined

/** Das Beenden des Baums eines Terminals. */
interface TreeEnding {
  kill(mode: KillMode): void
  /** Beim Beenden der App: Ziele aus `table`, SIGHUP an die Wurzel, sofort SIGKILL an jedes Ziel. */
  now(table: TableNow): void
}

function treeEnding(
  root: number,
  tree: PtyProcessTree,
  system: UnixProcesses,
  signal: (name: string) => void,
  done: (self: TreeEnding) => void
): TreeEnding {
  let targets: KillTargets | undefined
  let snapshot: Promise<void> | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let swept = false
  const targetsOf = (rows: ProcessTable | undefined): KillTargets => killTargets(rows, root, tree, system.self)
  const sweep = (): void => {
    if (swept) return
    swept = true
    clearTimeout(timer)
    system.kill(targets ?? targetsOf(undefined))
    done(self)
  }
  const self: TreeEnding = {
    kill(mode) {
      // Erst die Ziele, dann das Signal: Nach dem Ende der Wurzel stehen sie nicht mehr fest.
      snapshot ??= system.snapshot().then((rows) => void (targets ??= targetsOf(rows)))
      void snapshot.then(() => {
        if (swept) return
        signal(UNIX_SIGNALS[mode])
        if (mode === 'force') sweep()
        else timer ??= setTimeout(sweep, SESSION_KILL_AFTER_MS)
      })
    },
    now(table) {
      if (swept) return
      targets ??= targetsOf(table())
      signal('SIGHUP')
      sweep()
    }
  }
  return self
}

/** Eine Momentaufnahme erst, wenn jemand sie braucht, dann für alle dieselbe. */
function once(snapshotNow: () => ProcessTable | undefined): TableNow {
  let taken = false
  let table: ProcessTable | undefined
  return () => {
    if (!taken) table = snapshotNow()
    taken = true
    return table
  }
}

export function unixPty(
  log: Logger,
  spawn: NodePtySpawn = spawnNodePty,
  system: UnixProcesses = psProcesses(),
  list: ListProcesses = listProcesses
): PtyPort {
  /** Die lebenden Terminals, je mit dem, was `shutdown` für sie tut. */
  const live = new Set<(table: TableNow) => void>()
  /** Bäume, die nach dem Beenden noch auf ihr hartes Ende warten, auch wenn das Terminal schon geendet hat. */
  const ending = new Set<TreeEnding>()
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
          // Die Wurzel kann gerade geendet haben.
          log.error('Terminal beenden', error)
        }
      }
      const root = pty.pid
      const tree =
        root === undefined ? undefined : treeEnding(root, request.tree, system, signal, (self) => ending.delete(self))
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
            if (!tree) return pty.kill(UNIX_SIGNALS[mode])
            ending.add(tree)
            tree.kill(mode)
          },
          async processes() {
            if (!root) return undefined
            const rows = await processList()
            return rows && processesBelow(rows, root, request.tree, system.self)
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
      const stop = (table: TableNow): void => {
        if (tree) {
          ending.delete(tree)
          tree.now(table)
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
      const table = once(() => system.snapshotNow())
      for (const stop of [...live]) stop(table)
      for (const tree of [...ending]) tree.now(table)
    }
  }
}
