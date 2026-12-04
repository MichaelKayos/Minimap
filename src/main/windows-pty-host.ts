import type { IPtyForkOptions } from 'node-pty'
import { da1Responder } from './windows-pty-da1'

/** Nachrichten an den Helfer. `id` ist die Nummer des Terminals. */
export type PtyRequest =
  | { kind: 'start'; id: number; file: string; args: string[] | string; options: IPtyForkOptions }
  | { kind: 'write'; id: number; data: string }
  | { kind: 'resize'; id: number; cols: number; rows: number }
  | { kind: 'kill'; id: number }
  /** Zweite Stufe: Der Prozess endet nicht. Ein zweites `kill` der PTY ließe den Helfer abstürzen (#983). */
  | { kind: 'force'; id: number }

/** Nachrichten vom Helfer. */
export type PtyMessage =
  | { kind: 'started'; id: number }
  | { kind: 'data'; id: number; data: string }
  | { kind: 'exit'; id: number; exitCode: number; signal?: number }
  /** Gleich nach dem Start des Helfers: welche Version von node-pty, welches ConPTY. */
  | { kind: 'hello'; nodePty: string; conpty: { present: boolean; path: string } }
  /** Das mitgelieferte ConPTY fehlt. Die Terminals laufen mit dem eingebauten. */
  | { kind: 'conpty-missing'; path: string }
  /** Der Start ist gescheitert. Die Meldung im Terminal baut der Hauptprozess, in der Sprache der App. */
  | { kind: 'open-failed'; id: number; error: string }

/** Was der Helfer von einer PTY braucht. */
export interface FakeablePty {
  pid: number
  write(data: string): void
  resize(cols: number, rows: number): void
  kill(): void
  onData(listener: (data: string) => void): unknown
  onExit(listener: (exit: { exitCode: number; signal?: number }) => void): unknown
}

export interface PtyHostDependencies {
  send(message: PtyMessage): void
  spawn(file: string, args: string[] | string, options: IPtyForkOptions & { useConptyDll: boolean }): FakeablePty
  /** Ob das mitgelieferte ConPTY da ist. */
  conpty(): { present: boolean; path: string }
  killProcess(pid: number): void
}

interface Running {
  pty: FakeablePty
  da1: ReturnType<typeof da1Responder>
  killed: boolean
}

/**
 * Alle PTYs eines Fensters und der App in einem Prozess. Jede Nachricht trägt
 * die Nummer ihres Terminals; das Ende des einen berührt die anderen nicht.
 */
export function ptyHost(dependencies: PtyHostDependencies): { handle(request: PtyRequest): void } {
  const { send } = dependencies
  const running = new Map<number, Running>()
  let conpty: { present: boolean; path: string } | undefined

  function start(request: Extract<PtyRequest, { kind: 'start' }>): void {
    const { id } = request
    try {
      if (!conpty) {
        conpty = dependencies.conpty()
        if (!conpty.present) send({ kind: 'conpty-missing', path: conpty.path })
      }
      // Das eingebaute ConPTY sortiert Ausgabe um, verschluckt Abfragen und
      // zeichnet bei jeder Größenänderung alles neu. VS Code nimmt auch das mitgelieferte.
      const pty = dependencies.spawn(request.file, request.args, { ...request.options, useConptyDll: conpty.present })
      const da1 = da1Responder((answer) => pty.write(answer))
      running.set(id, { pty, da1, killed: false })
      pty.onData((data) => {
        da1.output(data)
        send({ kind: 'data', id, data })
      })
      pty.onExit((exit) => {
        running.delete(id)
        send({ kind: 'exit', id, ...exit })
      })
      send({ kind: 'started', id })
    } catch (error) {
      send({ kind: 'open-failed', id, error: String(error) })
      send({ kind: 'exit', id, exitCode: 1 })
    }
  }

  return {
    handle(request) {
      if (request.kind === 'start') return start(request)
      const terminal = running.get(request.id)
      if (!terminal) return
      try {
        if (request.kind === 'write') {
          const input = terminal.da1.input(request.data)
          if (input) terminal.pty.write(input)
        } else if (request.kind === 'resize') terminal.pty.resize(request.cols, request.rows)
        else if (request.kind === 'kill' && !terminal.killed) {
          terminal.killed = true
          terminal.pty.kill()
        } else if (request.kind === 'force') dependencies.killProcess(terminal.pty.pid)
      } catch {
        // Der Prozess kann zwischen Nachricht und Verarbeitung beendet worden sein.
      }
    }
  }
}
