import type { previousTerminal } from './previous'
import type { IPtyForkOptions } from 'node-pty'
import type { PtyProcess } from '../../../ports/pty'
import { outputBatcher, type OutputBatcher } from '../../../../shared/terminal/terminal-output'
import { conptyPrologue, DA1_ANSWER } from './da1'
import type { ContainedJob, JobProcess, JobsUnavailable, ProcessJobs } from './job-object'
import { terminalJobs, resolveExitCode } from './process-end'

/** Nachrichten an den Helfer. `id` ist die Nummer des Terminals. */
export type PtyRequest =
  /** Nur die noch gebundenen Jobs beenden, auch in der Restfrist nach einem kill. */
  | { kind: 'shutdown' }
  | { kind: 'start'; id: number; file: string; args: string[] | string; options: IPtyForkOptions }
  | { kind: 'write'; id: number; data: string }
  | { kind: 'resize'; id: number; cols: number; rows: number }
  /** Flusskontrolle: aufhören, die Ausgabe zu lesen, und weiterlesen (terminal/42). */
  | { kind: 'pause' | 'resume'; id: number }
  | { kind: 'kill'; id: number; manual?: true }
  /** Zweite Stufe: Der Prozess endet nicht. Ein zweites `kill` der PTY ließe den Helfer abstürzen (#983). */
  | { kind: 'force'; id: number }
  /** Welche Prozesse unter dem Prozess des Terminals laufen (Job-Objekt, terminal/25). Antwort mit `request`. */
  | { kind: 'processes'; id: number; request: number }

/** Fehler, die der Helfer abfängt, weil der Prozess schon weg sein kann. Gezählt je Terminal. */
type SwallowedErrors = Partial<
  Record<'write' | 'resize' | 'pause' | 'resume' | 'kill' | 'force' | 'socket' | 'job', number>
>

/** Nachrichten vom Helfer. */
export type PtyMessage =
  /**
   * `spawn` kam zurück: Der Prozess ist angelegt, wie `started` im Port. Scheitert
   * das Programm danach noch, kommt das als `exit` mit `beforeOutput`.
   */
  | { kind: 'started'; id: number; pid?: number }
  /** Ohne Job bleibt nur die Rückleitung zur eigenen Pseudokonsole. */
  | { kind: 'identified'; id: number; pid: number; stamp: string }
  /** Die Wurzel war nachweislich in einem Job dieses Helfers. */
  | { kind: 'contained'; id: number; pid: number; stamp?: string }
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
      exitCode: number | undefined
      signal?: number
      beforeOutput: boolean
      killed: boolean
      swallowed?: SwallowedErrors
    }
  /**
   * Gleich nach dem Start des Helfers: welche Version von node-pty, welches ConPTY,
   * und ob es Job-Objekte gibt (terminal/25); ohne sie gilt die Zusage über den Prozessbaum nicht.
   */
  | {
      kind: 'hello'
      nodePty: string
      conpty: { present: boolean; path: string }
      jobs: { loaded: true } | ({ loaded: false } & JobsUnavailable)
    }
  /** Das mitgelieferte ConPTY fehlt. Die Terminals laufen mit dem eingebauten. */
  | { kind: 'conpty-missing'; path: string }
  /** Start gescheitert. `never-started` gilt nur, wenn der Helfer noch keinen Spawn versucht hat. */
  | { kind: 'open-failed'; id: number; error: string; processEnd?: 'never-started' }
  /**
   * Antwort auf `processes` (`PtyHandle.tree`): die Nachkommen, die flachsten
   * zuerst, ohne den Prozess des Terminals, je mit PID; `command` ist nur der
   * Dateiname des Programms, etwa `node.exe` (die Befehlszeile läse nur der
   * fremde Prozess selbst). CPU und Speicher fehlen bis terminal/75. Ohne
   * Feld, wenn es kein Job-Objekt gibt oder die Abfrage scheitert.
   */
  | { kind: 'processes'; request: number; processes?: PtyProcess[] }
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
  onExit(listener: (exit: { exitCode: number | undefined; signal?: number }) => void): unknown
  /**
   * Fehler an der Leitung zur PTY (etwa ECONNRESET, wenn `claude` abstürzt). node-pty
   * wirft ihn weiter, solange niemand zuhört, und das beendete den ganzen Helfer.
   */
  onError(listener: (error: Error) => void): unknown
  /** Der native Rückruf kann erst nach dem Ende der Ausgabeleitung eintreffen. */
  readExitCode?(): number | undefined
}

interface PtyHostDependencies {
  send(message: PtyMessage): void
  spawn(file: string, args: string[] | string, options: IPtyForkOptions & { useConptyDll: boolean }): FakeablePty
  /** Ob das mitgelieferte ConPTY da ist. */
  conpty(): { present: boolean; path: string }
  killProcess(pid: number): void
  /** Ein Job-Objekt je Terminal (terminal/25); fehlt das Addon, ohne. */
  jobs?: ProcessJobs
  previousTerminal?: typeof previousTerminal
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
  manualWithoutJob?: true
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
  /** Ob die Aufnahme ins Job-Objekt schon versucht wurde; nur einmal. */
  jobTried: boolean
  previous?: ReturnType<typeof previousTerminal>
}

/** Lässt Windows innerhalb der zugesagten Sekunde Zeit, den Job zu beenden (ADR 0018). */
export const TREE_KILL_AFTER_MS = 750

/**
 * Alle PTYs eines Fensters und der App in einem Prozess. Jede Nachricht trägt
 * die Nummer ihres Terminals; das Ende des einen berührt die anderen nicht.
 */
export function ptyHost(dependencies: PtyHostDependencies): { handle(request: PtyRequest): void } {
  const { send } = dependencies
  const running = new Map<number, Running>()
  const bound = terminalJobs(TREE_KILL_AFTER_MS)
  let conpty: { present: boolean; path: string } | undefined

  /**
   * Das mitgelieferte ConPTY schickt vor dem Programm einen Vorspann mit einer
   * DA1-Abfrage (`ESC[c`) und hält die Ausgabe des Programms bis zu 3 s zurück,
   * bis eine Antwort kommt (node-pty #894). Der Helfer antwortet sofort und
   * entfernt die Abfrage; den Rest des Vorspanns schickt er mit der ersten
   * Ausgabe des Programms. So ist „erste Ausgabe“ die von `claude`.
   */
  function output(id: number, terminal: Running, data: string): void {
    // Die PID steht vor der ersten Ausgabe (dem Vorspann des ConPTY) fest.
    contain(id, terminal)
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
    let spawnAttempted = false
    try {
      if (!conpty) {
        conpty = dependencies.conpty()
        if (!conpty.present) send({ kind: 'conpty-missing', path: conpty.path })
      }
      // Das eingebaute ConPTY sortiert Ausgabe um, verschluckt Abfragen und
      // zeichnet bei jeder Größenänderung alles neu. VS Code nimmt auch das mitgelieferte.
      const options = { ...request.options, useConptyDll: conpty.present }
      spawnAttempted = true
      const pty = dependencies.spawn(request.file, request.args, options)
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
        batch,
        jobTried: false
      }
      running.set(id, terminal)
      contain(id, terminal)
      pty.onData((data) => {
        if (running.get(id) === terminal) output(id, terminal, data)
      })
      // Nur dieses Terminal endet; sein Ende meldet `onExit` mit der Zahl der Fehler.
      pty.onError(() => {
        if (running.get(id) !== terminal) return
        terminal.swallowed.socket = (terminal.swallowed.socket ?? 0) + 1
        try {
          killOnce(id, terminal)
        } catch {
          terminal.swallowed.kill = (terminal.swallowed.kill ?? 0) + 1
        }
      })
      pty.onExit((exit) => {
        // Der Socket ist zu. Ab jetzt darf nur noch der Job erreicht werden, nie eine PID.
        if (running.get(id) !== terminal) return
        running.delete(id)
        terminal.closing?.()
        terminal.batch.end()
        const tree = bound.get(id)
        resolveExitCode(exit.exitCode, pty.readExitCode, (exitCode) => {
          bound.waitForChildren(id, () => {
            terminal.previous?.dispose()
            bound.finished(id, exitCode)
            const swallowed = Object.keys(terminal.swallowed).length ? { swallowed: terminal.swallowed } : {}
            send({
              kind: 'exit',
              id,
              ...exit,
              exitCode,
              beforeOutput: !terminal.output,
              killed: terminal.killed || tree?.stopped === true,
              ...swallowed
            })
          })
        })
      })
      send({ kind: 'started', id, ...(terminal.pty.pid > 0 && { pid: terminal.pty.pid }) })
    } catch (error) {
      send({
        kind: 'open-failed',
        id,
        error: String(error),
        ...(!spawnAttempted && { processEnd: 'never-started' as const })
      })
      send({ kind: 'exit', id, exitCode: 1, beforeOutput: true, killed: false })
    }
  }

  /**
   * Nimmt den Prozess in ein eigenes Job-Objekt, sobald seine PID feststeht.
   * Was er vorher gestartet hat, gehört nicht dazu: Unter der Beta steht die PID
   * erst nach dem Start des Prozesses fest (gemessen rund 250 ms nach `spawn`).
   * Nach dem ersten Beenden oder Schließen nie mehr: Der Prozess kann dann schon
   * geendet haben, und seine PID gehört vielleicht einem fremden Prozess, den
   * das Ende des Jobs träfe. Kommt das Beenden, bevor die PID feststeht, bleibt
   * der Baum ohne Job (die Ausnahme der ersten Millisekunden, ADR 0018).
   */
  function contain(id: number, terminal: Running): void {
    const pid = terminal.pty.pid
    if (terminal.jobTried || terminal.killed || terminal.closed || pid <= 0) return
    terminal.jobTried = true
    const contained = dependencies.jobs?.contain(pid)
    const job = contained && 'job' in contained ? contained.job : undefined
    if (job) bound.add(id, job)
    else if (contained) terminal.swallowed.job = (terminal.swallowed.job ?? 0) + 1
    terminal.previous = dependencies.previousTerminal?.(pid, (force) => stopPrevious(id, terminal, job, force))
    const stamp = terminal.previous?.stamp
    if (job) send({ kind: 'contained', id, pid, ...(stamp && { stamp }) })
    else if (stamp) send({ kind: 'identified', id, pid, stamp })
  }

  /** Ohne Job-Objekt nur die noch gebundene PTY schließen, nie über ihre Prozessnummer. */
  function stopPrevious(id: number, terminal: Running, job: ContainedJob | undefined, force: boolean) {
    try {
      if (force && job) return job.signal?.()
      if (running.get(id) !== terminal) return
      if (force) killOnce(id, terminal)
      else end(id, terminal, 'kill', true)
    } catch {
      terminal.swallowed.job = (terminal.swallowed.job ?? 0) + 1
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
    [K in Exclude<PtyRequest['kind'], 'start' | 'processes' | 'shutdown'>]: (
      terminal: Running,
      request: Extract<PtyRequest, { kind: K }>
    ) => void
  } = {
    write: (terminal, request) => terminal.pty.write(request.data),
    resize: (terminal, request) => terminal.pty.resize(request.cols, request.rows),
    pause: (terminal) => flow(terminal, 'pause'),
    resume: (terminal) => flow(terminal, 'resume'),
    kill: (terminal, request) => end(request.id, terminal, 'kill', request.manual),
    force: (terminal, request) => end(request.id, terminal, 'force')
  }

  /**
   * Das Beenden durch die App: die PTY oder der Prozess, dazu der ganze Baum
   * (terminal/25). Die Frist für das harte Ende des Baums zählt ab dem
   * ersten Beenden, auch wenn `killOnce` das Schließen noch aufschiebt, bis die
   * PTY wieder liest (terminal/42).
   */
  function end(id: number, terminal: Running, kind: 'kill' | 'force', manual = false): void {
    terminal.killed = true
    // node-pty.kill beendet ConPTY hart. Strg+C lässt dem Agenten die Wahl.
    if (manual) {
      const job = bound.get(id)
      if (job) job.manual = true
      else terminal.manualWithoutJob = true
      terminal.previous?.markStopped()
      return terminal.pty.write('\x03')
    }
    if (kind === 'force' && terminal.manualWithoutJob) return killOnce(id, terminal)
    if (kind === 'force' && bound.get(id)?.manual) return bound.stop(id, kind)
    bound.stop(id, kind)
    if (kind === 'kill') killOnce(id, terminal)
    // Unter der Beta ist die PID 0, bis der Prozess steht: process.kill(0)
    // träfe den Helfer selbst und mit ihm alle Terminals.
    else if (terminal.pty.pid > 0) dependencies.killProcess(terminal.pty.pid)
    else killOnce(id, terminal)
  }

  function processes(request: Extract<PtyRequest, { kind: 'processes' }>): void {
    const terminal = running.get(request.id)
    let found: readonly JobProcess[] | undefined
    try {
      found = bound.get(request.id)?.job.processes()
    } catch {
      found = undefined
    }
    const tree = terminal && found && descendants(terminal.pty.pid, found)
    send({ kind: 'processes', request: request.request, ...(tree && { processes: tree }) })
  }

  return {
    handle(request) {
      if (request.kind === 'shutdown') return bound.shutdown()
      if (request.kind === 'start') return start(request)
      if (request.kind === 'processes') return processes(request)
      const terminal = running.get(request.id)
      if (!terminal) {
        if ((request.kind === 'kill' && !request.manual) || request.kind === 'force')
          bound.stop(request.id, request.kind)
        return
      }
      try {
        const act = actions[request.kind] as (terminal: Running, request: PtyRequest) => void
        act(terminal, request)
      } catch {
        // Der Prozess kann zwischen Nachricht und Verarbeitung beendet worden sein. Eine Größe für ein
        // beendetes Terminal geht ohne Verlust verloren (node-pty: „Cannot resize a pty that has already
        // exited“), darum zählt sie nicht (testarchitektur/85); eine verlorene Eingabe zählt.
        if (request.kind === 'resize') return
        terminal.swallowed[request.kind] = (terminal.swallowed[request.kind] ?? 0) + 1
      }
    }
  }
}

/** Der Dateiname aus dem Pfad eines Programms. */
const fileName = (path: string): string => path.slice(Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/')) + 1)

/**
 * Die Prozesse des Jobs ohne `root`, die flachsten zuerst: erst die Kinder von
 * `root`, dann deren Kinder. Wessen Eltern schon geendet haben, kommt danach.
 */
export function descendants(root: number, found: readonly JobProcess[]): PtyProcess[] {
  const rest = found.filter((process) => process.pid !== root)
  const ordered: JobProcess[] = []
  let parents = new Set([root])
  while (parents.size) {
    const level = rest.filter(
      (process) => process.ppid !== undefined && parents.has(process.ppid) && !ordered.includes(process)
    )
    ordered.push(...level)
    parents = new Set(level.map((process) => process.pid))
  }
  ordered.push(...rest.filter((process) => !ordered.includes(process)))
  return ordered.map(({ pid, name }) => ({ pid, command: fileName(name) }))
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
