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
 * `host-lost`. Endet ein Terminal von selbst, bleibt, was es gestartet hat;
 * ausgenommen nach `beginQuit` (terminal/54): Dann legt eine Momentaufnahme die
 * Ziele jedes lebenden Terminals fest, und `shutdown` beendet sie, auch wenn das
 * Terminal vorher endet. Jede spätere Momentaufnahme kommt hinzu; die Art des
 * Baums gilt auch hier, der Hintergrunddienst von Claude Code bleibt.
 *
 * Die Prozesse unter einem Terminal (`tree`) nennt `ps` mit Befehlszeile, CPU
 * und Speicher (`process-list.ts`, terminal/49, terminal/74), dieselbe
 * Rechnung wie für das Ende; eine Abfrage für alle Terminals des Ports.
 */
import { spawn as spawnNodePty, type IPty, type IPtyForkOptions } from 'node-pty'
import { OUTPUT_BATCH_MS, outputBatcher } from '../../../shared/terminal/terminal-output'
import type { Logger } from '../../ports/logger'
import type { PtyPort, PtyProcessTree } from '../../ports/pty'
import { sessionEnding } from './session-ending'
import { openFailedPty, ptyHandle, type KillMode } from './handle'
import { listProcesses, sharedProcessList, type SharedProcessList } from './process-list'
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
  /** Beim Beginn des Beendens der App (`beginQuit`): Ziele aus `table` festhalten. */
  pin(table: TableNow): void
  /**
   * Beim Beenden der App: Ziele aus `table`, SIGHUP an die Wurzel, sofort SIGKILL
   * an jedes Ziel. Ist die Wurzel schon geendet, gelten die Ziele von vorher.
   */
  now(table: TableNow): void
  /** Die Wurzel ist geendet. */
  ended(): void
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
  let rootEnded = false
  const targetsOf = (rows: ProcessTable | undefined): KillTargets => killTargets(rows, root, tree, system.self)
  /** Jede Momentaufnahme fügt hinzu: Eine nach dem Ende der Wurzel nennt nur noch die Wurzel. */
  const add = (rows: ProcessTable | undefined): void => void (targets = joined(targets, targetsOf(rows)))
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
      snapshot ??= system.snapshot().then(add)
      void snapshot.then(() => {
        if (swept) return
        signal(UNIX_SIGNALS[mode])
        if (mode === 'force') sweep()
        else timer ??= setTimeout(sweep, SESSION_KILL_AFTER_MS)
      })
    },
    pin(table) {
      if (!swept) add(table())
    },
    now(table) {
      if (swept) return
      if (!rootEnded || !targets) add(table())
      if (!rootEnded) signal('SIGHUP')
      sweep()
    },
    ended() {
      rootEnded = true
    }
  }
  return self
}

/** Beide Ziele zusammen, jede Gruppe und PID einmal. */
function joined(before: KillTargets | undefined, more: KillTargets): KillTargets {
  if (!before) return more
  return {
    groups: [...new Set([...before.groups, ...more.groups])],
    pids: [...new Set([...before.pids, ...more.pids])]
  }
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
  /** Ein `ps` für alle Terminals, die zugleich oder kurz nacheinander fragen (terminal/49, terminal/74), und für den Systemmonitor (systemmonitor/03). */
  processList: SharedProcessList = sharedProcessList(listProcesses)
): PtyPort {
  /** Die lebenden Terminals, je mit dem, was `shutdown` für sie tut. */
  const live = new Set<(table: TableNow) => void>()
  /** Bäume, die nach dem Beenden noch auf ihr hartes Ende warten, auch wenn das Terminal schon geendet hat. */
  const ending = new Set<TreeEnding>()
  /** Die Bäume der lebenden Terminals, für `beginQuit`. */
  const living = new Set<TreeEnding>()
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
      let manualEnd: ReturnType<typeof sessionEnding> | undefined
      const tree =
        root === undefined ? undefined : treeEnding(root, request.tree, system, signal, (self) => ending.delete(self))
      function endTerminal(mode: KillMode, manual?: boolean) {
        // Der Timer des Baums wäre schon eine automatische Eskalation.
        if (manual && mode !== 'force' && root) {
          manualEnd ??= sessionEnding(root, system)
          return
        }
        if (manualEnd && mode === 'force') return void manualEnd.force()
        if (!tree) return pty.kill(UNIX_SIGNALS[mode])
        ending.add(tree)
        tree.kill(mode)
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
              if (manualEnd) void manualEnd.exited(() => listener(exit))
              else listener(exit)
            })
          }
        },
        {
          started: Promise.resolve(true),
          pid: () => root,
          kill: endTerminal,
          async tree(age) {
            if (!root) return undefined
            const rows = await processList(age)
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
        } else signal(UNIX_SIGNALS.hangup)
        // Unmittelbar am Prozess, nicht über `handle.kill`: Das Ende ist `host-lost`, kein Beenden durch die App.
        end({ kind: 'host-lost' })
      }
      live.add(stop)
      if (tree) living.add(tree)
      handle.onExit(() => {
        live.delete(stop)
        if (!tree) return
        tree.ended()
        living.delete(tree)
      })
      return handle
    },
    warmUp() {},
    waitsForExitsOnQuit: true,
    beginQuit() {
      const table = once(() => system.snapshotNow())
      for (const tree of living) {
        ending.add(tree)
        tree.pin(table)
      }
    },
    shutdown() {
      const table = once(() => system.snapshotNow())
      for (const stop of [...live]) stop(table)
      for (const tree of [...ending]) tree.now(table)
    }
  }
}
