import type { IPtyForkOptions } from 'node-pty'
import { conptyPrologue, DA1_ANSWER } from './windows-pty-da1'

/** Nachrichten an den Helfer. `id` ist die Nummer des Terminals. */
export type PtyRequest =
  | { kind: 'start'; id: number; file: string; args: string[] | string; options: IPtyForkOptions }
  | { kind: 'write'; id: number; data: string }
  | { kind: 'resize'; id: number; cols: number; rows: number }
  | { kind: 'kill'; id: number }
  /** Zweite Stufe: Der Prozess endet nicht. Ein zweites `kill` der PTY ließe den Helfer abstürzen (#983). */
  | { kind: 'force'; id: number }

/** Fehler, die der Helfer abfängt, weil der Prozess schon weg sein kann. Gezählt je Terminal. */
export type SwallowedErrors = Partial<Record<'write' | 'resize' | 'kill' | 'force' | 'socket', number>>

/** Nachrichten vom Helfer. */
export type PtyMessage =
  | { kind: 'started'; id: number }
  | { kind: 'data'; id: number; data: string }
  | { kind: 'exit'; id: number; exitCode: number; signal?: number; swallowed?: SwallowedErrors }
  /** Gleich nach dem Start des Helfers: welche Version von node-pty, welches ConPTY. */
  | { kind: 'hello'; nodePty: string; conpty: { present: boolean; path: string } }
  /** Das mitgelieferte ConPTY fehlt. Die Terminals laufen mit dem eingebauten. */
  | { kind: 'conpty-missing'; path: string }
  /** `spawn` warf. Die Meldung im Terminal baut der Hauptprozess, in der Sprache der App. */
  | { kind: 'open-failed'; id: number; error: string }
  /**
   * Der Prozess endete vor seiner ersten Ausgabe. Die Beta von node-pty startet
   * asynchron: Ein gescheiterter Start kommt nicht mehr als Wurf, sondern so.
   */
  | { kind: 'start-failed'; id: number; exitCode: number }
  /** Eine Ausnahme, die den Helfer beendet. Kommt vor seinem Ende. */
  | { kind: 'fatal'; stack: string }

/** Was der Helfer von einer PTY braucht. */
export interface FakeablePty {
  /** Unter der Beta 0, bis der Prozess steht. */
  pid: number
  write(data: string): void
  resize(cols: number, rows: number): void
  kill(): void
  onData(listener: (data: string) => void): unknown
  onExit(listener: (exit: { exitCode: number; signal?: number }) => void): unknown
  /**
   * Fehler an der Leitung zur PTY (etwa ECONNRESET, wenn `claude` abstürzt). node-pty
   * wirft ihn weiter, solange niemand zuhört, und das beendete den ganzen Helfer.
   */
  onError(listener: (error: Error) => void): unknown
}

export interface PtyHostDependencies {
  send(message: PtyMessage): void
  spawn(file: string, args: string[] | string, options: IPtyForkOptions & { useConptyDll: boolean }): FakeablePty
  /** Ob das mitgelieferte ConPTY da ist. */
  conpty(): { present: boolean; path: string }
  killProcess(pid: number): void
  /**
   * Bündeln (Feinschliff 08): Das erste Stück nach einer Pause geht sofort,
   * was danach kommt, sammelt der Helfer je Terminal so viele ms und schickt
   * es als ein Stück. Ohne Wert geht jede Ausgabe sofort.
   */
  batchMs?: number
}

interface Running {
  pty: FakeablePty
  killed: boolean
  /** Vorspann des ConPTY, zurückgehalten bis zur ersten Ausgabe des Programms. */
  prologue: string
  /** Ausgabe des Programms selbst, nicht nur die Abfrage des ConPTY. */
  output: boolean
  swallowed: SwallowedErrors
  /** Gesammelte Ausgabe, noch nicht geschickt. */
  pending: string
  timer: ReturnType<typeof setTimeout> | undefined
}

/** Endet mit der ersten Hälfte eines Zeichens aus zwei UTF-16-Einheiten: die zweite kommt noch. */
function endsInHalf(text: string): boolean {
  const last = text.charCodeAt(text.length - 1)
  return last >= 0xd800 && last <= 0xdbff
}

/**
 * Alle PTYs eines Fensters und der App in einem Prozess. Jede Nachricht trägt
 * die Nummer ihres Terminals; das Ende des einen berührt die anderen nicht.
 */
export function ptyHost(dependencies: PtyHostDependencies): { handle(request: PtyRequest): void } {
  const { send } = dependencies
  const running = new Map<number, Running>()
  let conpty: { present: boolean; path: string } | undefined

  /**
   * Das mitgelieferte ConPTY schickt vor dem Programm einen Vorspann mit einer
   * DA1-Abfrage (`ESC[c`) und hält die Ausgabe des Programms bis zu 3 s zurück,
   * bis eine Antwort kommt (node-pty #894). Der Helfer antwortet sofort und
   * entfernt die Abfrage; den Rest des Vorspanns schickt er mit der ersten
   * Ausgabe des Programms. So ist „erste Ausgabe“ die von `claude`.
   */
  function output(id: number, terminal: Running, data: string): void {
    if (!terminal.output) {
      const prologue = conptyPrologue(data)
      if (prologue) {
        if (prologue.da1) terminal.pty.write(DA1_ANSWER)
        terminal.prologue += prologue.rest
        return
      }
      terminal.output = true
      data = terminal.prologue + data
      terminal.prologue = ''
    }
    const { batchMs } = dependencies
    if (batchMs === undefined) return send({ kind: 'data', id, data })
    terminal.pending += data
    // Nach einer Pause sofort: Das Echo eines Tastendrucks wartet nicht. Unter
    // Windows feuert ein Timer frühestens nach rund 15 ms.
    if (terminal.timer !== undefined) return
    flush(id, terminal)
    const tick = (): void => {
      terminal.timer = undefined
      // Nur neu stellen, wenn etwas ging: Eine wartende Zeichenhälfte geht mit dem
      // nächsten Stück, das ohne Timer sofort gesendet wird (Nachlauf 02).
      if (flush(id, terminal)) terminal.timer = setTimeout(tick, batchMs)
    }
    terminal.timer = setTimeout(tick, batchMs)
  }

  /**
   * Schickt das Gesammelte. Außer am Ende wartet eine Zeichenhälfte auf das nächste Stück.
   * `true`: Es ging etwas.
   */
  function flush(id: number, terminal: Running, final = false): boolean {
    if (final) {
      clearTimeout(terminal.timer)
      terminal.timer = undefined
    }
    let data = terminal.pending
    terminal.pending = ''
    if (!final && endsInHalf(data)) {
      terminal.pending = data.slice(-1)
      data = data.slice(0, -1)
    }
    if (!data) return false
    send({ kind: 'data', id, data })
    return true
  }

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
      const terminal: Running = {
        pty, killed: false, prologue: '', output: false, swallowed: {}, pending: '', timer: undefined
      }
      running.set(id, terminal)
      pty.onData((data) => output(id, terminal, data))
      // Nur dieses Terminal endet; sein Ende meldet `onExit` mit der Zahl der Fehler.
      pty.onError(() => {
        terminal.swallowed.socket = (terminal.swallowed.socket ?? 0) + 1
        killOnce(terminal)
      })
      pty.onExit((exit) => {
        running.delete(id)
        // Das letzte Stück geht sofort, vor dem Ende.
        flush(id, terminal, true)
        if (!terminal.output && !terminal.killed && exit.exitCode !== 0) {
          send({ kind: 'start-failed', id, exitCode: exit.exitCode })
        }
        const swallowed = Object.keys(terminal.swallowed).length ? { swallowed: terminal.swallowed } : {}
        send({ kind: 'exit', id, ...exit, ...swallowed })
      })
      send({ kind: 'started', id })
    } catch (error) {
      send({ kind: 'open-failed', id, error: String(error) })
      send({ kind: 'exit', id, exitCode: 1 })
    }
  }

  /** Das eine `kill` der PTY. Ein zweites ließe den Helfer abstürzen (#983). */
  function killOnce(terminal: Running): void {
    if (terminal.killed) return
    terminal.killed = true
    terminal.pty.kill()
  }

  return {
    handle(request) {
      if (request.kind === 'start') return start(request)
      const terminal = running.get(request.id)
      if (!terminal) return
      try {
        if (request.kind === 'write') terminal.pty.write(request.data)
        else if (request.kind === 'resize') terminal.pty.resize(request.cols, request.rows)
        else if (request.kind === 'kill') killOnce(terminal)
        // Unter der Beta ist die PID 0, bis der Prozess steht: process.kill(0)
        // träfe den Helfer selbst und mit ihm alle Terminals.
        else if (terminal.pty.pid > 0) dependencies.killProcess(terminal.pty.pid)
        else killOnce(terminal)
      } catch {
        // Der Prozess kann zwischen Nachricht und Verarbeitung beendet worden sein.
        terminal.swallowed[request.kind] = (terminal.swallowed[request.kind] ?? 0) + 1
      }
    }
  }
}

export interface FatalExitDependencies {
  post(message: PtyMessage): void
  writeStderr(text: string): void
  exit(code: number): void
  /** Später ausführen, etwa `setImmediate`: Die Nachricht muss den Prozess noch verlassen. */
  defer(run: () => void): void
}

/**
 * Was den Helfer beendet, steht mit Stack im Protokoll des Hauptprozesses und auf
 * stderr. Beendet wird erst danach: Ein sofortiges `exit` kann die Nachricht
 * verschlucken (Nachlauf 02).
 */
export function fatalExit(error: unknown, deps: FatalExitDependencies): void {
  const stack = error instanceof Error ? String(error.stack ?? error) : String(error)
  try {
    deps.writeStderr(`ConPTY-Helfer: ${stack}\n`)
    deps.post({ kind: 'fatal', stack })
  } catch {
    // Der Port kann schon zu sein; beendet wird trotzdem.
  } finally {
    deps.defer(() => deps.exit(1))
  }
}
