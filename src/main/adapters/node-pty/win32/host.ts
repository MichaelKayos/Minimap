import type { IPtyForkOptions } from 'node-pty'
import { outputBatcher, type OutputBatcher } from '../../../../shared/terminal/terminal-output'
import { conptyPrologue, DA1_ANSWER } from './da1'

/** Nachrichten an den Helfer. `id` ist die Nummer des Terminals. */
export type PtyRequest =
  | { kind: 'start'; id: number; file: string; args: string[] | string; options: IPtyForkOptions }
  | { kind: 'write'; id: number; data: string }
  | { kind: 'resize'; id: number; cols: number; rows: number }
  /** Flusskontrolle: aufhören, die Ausgabe zu lesen, und weiterlesen (terminal/42). */
  | { kind: 'pause' | 'resume'; id: number }
  | { kind: 'kill'; id: number }
  /** Zweite Stufe: Der Prozess endet nicht. Ein zweites `kill` der PTY ließe den Helfer abstürzen (#983). */
  | { kind: 'force'; id: number }

/** Fehler, die der Helfer abfängt, weil der Prozess schon weg sein kann. Gezählt je Terminal. */
type SwallowedErrors = Partial<Record<'write' | 'resize' | 'pause' | 'resume' | 'kill' | 'force' | 'socket', number>>

/** Nachrichten vom Helfer. */
export type PtyMessage =
  /**
   * `spawn` kam zurück: Der Prozess ist angelegt, wie `started` im Port. Scheitert
   * das Programm danach noch, kommt das als `exit` mit `beforeOutput`.
   */
  | { kind: 'started'; id: number }
  | { kind: 'data'; id: number; data: string }
  /**
   * `beforeOutput`: Der Prozess endete vor seiner ersten Ausgabe (der Vorspann des
   * ConPTY zählt nicht). `killed`: Der Hauptprozess hat das Ende verlangt (`kill`
   * oder `force`); ein Fehler an der Leitung zählt nicht. Die Beta von
   * node-pty startet asynchron: Ein gescheiterter Start kommt nicht als Wurf, sondern so.
   */
  | {
      kind: 'exit'
      id: number
      exitCode: number
      signal?: number
      beforeOutput: boolean
      killed: boolean
      swallowed?: SwallowedErrors
    }
  /** Gleich nach dem Start des Helfers: welche Version von node-pty, welches ConPTY. */
  | { kind: 'hello'; nodePty: string; conpty: { present: boolean; path: string } }
  /** Das mitgelieferte ConPTY fehlt. Die Terminals laufen mit dem eingebauten. */
  | { kind: 'conpty-missing'; path: string }
  /** `spawn` warf. Die Meldung im Terminal baut der Hauptprozess, in der Sprache der App. */
  | { kind: 'open-failed'; id: number; error: string }
  /** Eine Ausnahme, die den Helfer beendet. Kommt vor seinem Ende. */
  | { kind: 'fatal'; stack: string }

/** Was der Helfer von einer PTY braucht. */
export interface FakeablePty {
  /** Unter der Beta 0, bis der Prozess steht. */
  pid: number
  write(data: string): void
  resize(cols: number, rows: number): void
  pause(): void
  resume(): void
  kill(): void
  onData(listener: (data: string) => void): unknown
  onExit(listener: (exit: { exitCode: number; signal?: number }) => void): unknown
  /**
   * Fehler an der Leitung zur PTY (etwa ECONNRESET, wenn `claude` abstürzt). node-pty
   * wirft ihn weiter, solange niemand zuhört, und das beendete den ganzen Helfer.
   */
  onError(listener: (error: Error) => void): unknown
}

interface PtyHostDependencies {
  send(message: PtyMessage): void
  spawn(file: string, args: string[] | string, options: IPtyForkOptions & { useConptyDll: boolean }): FakeablePty
  /** Ob das mitgelieferte ConPTY da ist. */
  conpty(): { present: boolean; path: string }
  killProcess(pid: number): void
  /** Bündeln (Feinschliff 08, `outputBatcher`): so viele ms je Terminal. */
  batchMs: number
}

/**
 * So lange wartet ein `kill` nach dem Weiterlesen höchstens auf Ausgabe. Kommt
 * keine, war die Leitung leer, und es schließt trotzdem.
 */
export const DRAIN_LIMIT_MS = 250

interface Running {
  pty: FakeablePty
  /** Der Hauptprozess hat das Ende verlangt. */
  killed: boolean
  /** Das eine `kill` der PTY ist verlangt, vom Hauptprozess oder nach einem Fehler an der Leitung. */
  closed: boolean
  /**
   * Flusskontrolle: `paused` liest nicht, `draining` liest wieder, aber seit
   * dem Weiterlesen kam noch keine Ausgabe an.
   */
  flow: 'reading' | 'paused' | 'draining'
  /** Ein `kill`, das wartet, bis wieder gelesen wird; räumt seinen Zeitgeber weg. */
  closing: (() => void) | undefined
  /** Vorspann des ConPTY, zurückgehalten bis zur ersten Ausgabe des Programms. */
  prologue: string
  /** Ausgabe des Programms selbst, nicht nur die Abfrage des ConPTY. */
  output: boolean
  swallowed: SwallowedErrors
  batch: OutputBatcher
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
    if (terminal.flow === 'draining') {
      terminal.flow = 'reading'
      // Erst im nächsten Durchlauf: Der Socket liest dann schon weiter.
      if (terminal.closing) setImmediate(() => closeNow(id, terminal))
    }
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
    terminal.batch.push(data)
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
      const batch = outputBatcher((data) => send({ kind: 'data', id, data }), dependencies.batchMs)
      const terminal: Running = {
        pty,
        killed: false,
        closed: false,
        flow: 'reading',
        closing: undefined,
        prologue: '',
        output: false,
        swallowed: {},
        batch
      }
      running.set(id, terminal)
      pty.onData((data) => output(id, terminal, data))
      // Nur dieses Terminal endet; sein Ende meldet `onExit` mit der Zahl der Fehler.
      pty.onError(() => {
        terminal.swallowed.socket = (terminal.swallowed.socket ?? 0) + 1
        killOnce(id, terminal)
      })
      pty.onExit((exit) => {
        running.delete(id)
        terminal.closing?.()
        // Das letzte Stück geht sofort, vor dem Ende.
        terminal.batch.end()
        const swallowed = Object.keys(terminal.swallowed).length ? { swallowed: terminal.swallowed } : {}
        send({ kind: 'exit', id, ...exit, beforeOutput: !terminal.output, killed: terminal.killed, ...swallowed })
      })
      send({ kind: 'started', id })
    } catch (error) {
      send({ kind: 'open-failed', id, error: String(error) })
      send({ kind: 'exit', id, exitCode: 1, beforeOutput: true, killed: false })
    }
  }

  /**
   * Das eine `kill` der PTY. Ein zweites ließe den Helfer abstürzen (#983).
   * Liest die PTY gerade nicht (angehalten oder eben erst weitergelesen),
   * liest sie erst weiter und schließt, sobald wieder Ausgabe ankommt, höchstens
   * nach `DRAIN_LIMIT_MS`: Mit voller Leitung kann das Schließen des ConPTY
   * hängen und mit ihm der Helfer, also jedes Terminal.
   */
  function killOnce(id: number, terminal: Running): void {
    if (terminal.closed) return
    terminal.closed = true
    if (terminal.flow === 'reading') return terminal.pty.kill()
    if (terminal.flow === 'paused') {
      terminal.flow = 'draining'
      terminal.pty.resume()
    }
    const limit = setTimeout(() => closeNow(id, terminal), DRAIN_LIMIT_MS)
    terminal.closing = () => clearTimeout(limit)
  }

  /** Das aufgeschobene `kill`, außerhalb von `handle`: Es fängt seinen Fehler selbst. */
  function closeNow(id: number, terminal: Running): void {
    if (!terminal.closing || running.get(id) !== terminal) return
    terminal.closing()
    terminal.closing = undefined
    try {
      terminal.pty.kill()
    } catch {
      terminal.swallowed.kill = (terminal.swallowed.kill ?? 0) + 1
    }
  }

  /** Anhalten und Weiterlesen; nach dem verlangten Ende hält nichts mehr an, sonst käme es nie an. */
  function flow(terminal: Running, kind: 'pause' | 'resume'): void {
    if (kind === 'pause') {
      if (terminal.closed || terminal.killed || terminal.flow === 'paused') return
      terminal.flow = 'paused'
      return terminal.pty.pause()
    }
    if (terminal.flow !== 'paused') return
    terminal.flow = 'draining'
    terminal.pty.resume()
  }

  /** Je Art einer Nachricht an ein laufendes Terminal, was der Helfer tut. */
  const actions: {
    [K in Exclude<PtyRequest['kind'], 'start'>]: (terminal: Running, request: Extract<PtyRequest, { kind: K }>) => void
  } = {
    write: (terminal, request) => terminal.pty.write(request.data),
    resize: (terminal, request) => terminal.pty.resize(request.cols, request.rows),
    pause: (terminal) => flow(terminal, 'pause'),
    resume: (terminal) => flow(terminal, 'resume'),
    kill(terminal, request) {
      terminal.killed = true
      killOnce(request.id, terminal)
    },
    force(terminal, request) {
      terminal.killed = true
      // Unter der Beta ist die PID 0, bis der Prozess steht: process.kill(0)
      // träfe den Helfer selbst und mit ihm alle Terminals.
      if (terminal.pty.pid > 0) dependencies.killProcess(terminal.pty.pid)
      else killOnce(request.id, terminal)
    }
  }

  return {
    handle(request) {
      if (request.kind === 'start') return start(request)
      const terminal = running.get(request.id)
      if (!terminal) return
      try {
        const act = actions[request.kind] as (terminal: Running, request: PtyRequest) => void
        act(terminal, request)
      } catch {
        // Der Prozess kann zwischen Nachricht und Verarbeitung beendet worden sein.
        terminal.swallowed[request.kind] = (terminal.swallowed[request.kind] ?? 0) + 1
      }
    }
  }
}

interface FatalExitDependencies {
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
