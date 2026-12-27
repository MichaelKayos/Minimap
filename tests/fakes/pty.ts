/**
 * Ein `PtyHandle` und ein `PtyPort` für Tests: Der Test bestimmt Start,
 * Ausgabe und Ende und liest, was ankam.
 */
import type {
  PtyExit,
  PtyHandle,
  PtyPort,
  PtyProcess,
  PtyProcessEnd,
  PtySpawnRequest,
  TreeAge
} from '@src/main/ports/pty'

type Disposable = ReturnType<PtyHandle['onData']>

type KillMode = Parameters<PtyHandle['kill']>[0]

export interface FakePty extends PtyHandle {
  readonly request: PtySpawnRequest
  readonly written: string[]
  readonly resized: Array<[number, number]>
  /** Jeder Aufruf von `kill`, auch die ohne Wirkung. */
  readonly kills: KillMode[]
  /** Ob die Ausgabe gerade angehalten ist (`pause`), und jeder Wechsel. */
  readonly paused: boolean
  readonly flow: Array<'pause' | 'resume'>
  /**
   * Die Prozesse unter ihrem Prozess, die `tree` nennt, solange sie läuft
   * (terminal/49, terminal/74); `undefined`: nicht feststellbar. Anfangs keine.
   */
  below: readonly PtyProcess[] | undefined
  /** Wie oft `tree` gefragt wurde. */
  readonly treeQueries: number
  /** Je Frage an `tree`, wie alt die Antwort sein darf (terminal/74). */
  readonly treeAges: TreeAge[]
  /** Startet die PTY; bis dahin wartet `started`. */
  start(running?: boolean): void
  /** Das Programm schreibt; angehalten (`pause`) kommt es erst mit `resume` an. */
  output(text: string): void
  /** Beendet die PTY. Ohne Angabe: `exited` mit Code 0. */
  exit(exit?: Partial<Extract<PtyExit, { kind: 'exited' }>> | PtyExit): void
  readonly exited: boolean
}

/** Ruft einen Zuhörer; wirft er, hören die anderen trotzdem (wie der Adapter, der den Fehler ins Protokoll schreibt). */
function call<T>(listener: (value: T) => void, value: T): void {
  try {
    listener(value)
  } catch {
    // Die Zusage des Ports: Ein werfender Zuhörer hält die anderen nicht auf.
  }
}

function listeners<T>() {
  const all = new Set<(value: T) => void>()
  return {
    add(listener: (value: T) => void): Disposable {
      all.add(listener)
      return { dispose: () => void all.delete(listener) }
    },
    emit: (value: T) => [...all].forEach((listener) => call(listener, value))
  }
}

/** Endet mit der ersten Hälfte eines Zeichens aus zwei UTF-16-Einheiten. */
function endsInHalf(text: string): boolean {
  const last = text.charCodeAt(text.length - 1)
  return last >= 0xd800 && last <= 0xdbff
}

export interface FakePtyOptions {
  /** Ob `started` sofort `true` ist, wie unter Unix. Sonst ruft der Test `start()`. */
  startedAtOnce?: boolean
  /**
   * Was `kill` tut, etwa das Terminal beenden. Wie im Port: je Art höchstens
   * einmal, nicht nach dem Ende, `force` erst, wenn `started` true wurde.
   */
  onKill?(pty: FakePty, mode: KillMode): void
  /** Was `write` beim Programm auslöst, etwa ein Echo. */
  onWrite?(pty: FakePty, text: string): void
}

export function fakePty(request: PtySpawnRequest, options: FakePtyOptions = {}): FakePty {
  const data = listeners<string>()
  const exits = listeners<{ exit: PtyExit; processEnd?: PtyProcessEnd }>()
  let markStarted!: (running: boolean) => void
  const started = new Promise<boolean>((resolve) => (markStarted = resolve))
  let exited = false
  let hadOutput = false
  /** Die erste Hälfte eines Zeichens, bis die zweite kommt. */
  let half = ''
  /** Das Ende, für Zuhörer, die sich danach anmelden. */
  let ending: { exit: PtyExit; processEnd?: PtyProcessEnd } | undefined
  const effective = new Set<KillMode>()
  /** Was das Programm angehalten schrieb. */
  const held: string[] = []
  /** Ganze Zeichen an die Zuhörer; die erste Hälfte eines Zeichens wartet auf die zweite. */
  const deliver = (text: string): void => {
    let whole = half + text
    half = ''
    if (endsInHalf(whole)) {
      half = whole.slice(-1)
      whole = whole.slice(0, -1)
    }
    if (!whole) return
    hadOutput = true
    data.emit(whole)
  }
  const flowOn = (): void => {
    pty.flow.push('resume')
    held.splice(0).forEach(deliver)
  }
  let queries = 0
  const pty: FakePty = {
    request,
    written: [],
    resized: [],
    kills: [],
    flow: [],
    get paused() {
      return pty.flow.at(-1) === 'pause'
    },
    started,
    below: [],
    get treeQueries() {
      return queries
    },
    treeAges: [],
    get exited() {
      return exited
    },
    start: (running = true) => markStarted(running),
    output(text) {
      if (exited) return
      // Angehalten liest niemand: Die Ausgabe wartet bis `resume`.
      if (pty.paused) held.push(text)
      else deliver(text)
    },
    exit(exit = {}) {
      if (exited) return
      held.splice(0).forEach(deliver)
      // Wie der Bündler der Adapter: Was noch wartet, geht vor dem Ende.
      if (half) data.emit(half)
      exited = true
      markStarted(false)
      const other = (value: typeof exit): value is Exclude<PtyExit, { kind: 'exited' }> =>
        value.kind !== undefined && value.kind !== 'exited'
      const observed: PtyExit = other(exit)
        ? exit
        : { beforeOutput: !hadOutput, killed: pty.kills.length > 0, code: 0, ...exit, kind: 'exited' }
      const processEnd =
        observed.kind === 'exited' ? 'root-exited' : observed.kind === 'open-failed' ? 'never-started' : undefined
      ending = { exit: observed, ...(processEnd && { processEnd }) }
      exits.emit(ending)
    },
    write(text) {
      if (exited) return
      pty.written.push(text)
      options.onWrite?.(pty, text)
    },
    resize(cols, rows) {
      if (!exited) pty.resized.push([cols, rows])
    },
    pause() {
      if (!exited && !pty.paused && pty.kills.length === 0) pty.flow.push('pause')
    },
    resume() {
      if (!exited && pty.paused) flowOn()
    },
    kill(mode) {
      pty.kills.push(mode)
      // Wie der Adapter: Ein angehaltenes Terminal liest vor dem Ende weiter.
      if (!exited && pty.paused) flowOn()
      if (exited || effective.has(mode)) return
      effective.add(mode)
      if (mode !== 'force') return options.onKill?.(pty, mode)
      void started.then((running) => {
        if (running && !exited) options.onKill?.(pty, mode)
      })
    },
    tree(age = 'fresh') {
      queries++
      pty.treeAges.push(age)
      return Promise.resolve(exited ? [] : pty.below)
    },
    onData: (listener) => data.add(listener),
    onExit(listener) {
      const notify = ({ exit, processEnd }: NonNullable<typeof ending>): void => listener(exit, processEnd)
      if (!ending) return exits.add(notify)
      // Nachgeliefert im nächsten Mikrotask, wie im Port.
      const exit = ending
      let active = true
      queueMicrotask(() => {
        if (active) call(notify, exit)
      })
      return { dispose: () => void (active = false) }
    }
  }
  if (options.startedAtOnce ?? true) markStarted(true)
  return pty
}

/**
 * Ein Port, der jede gestartete PTY aufhebt. `waitsForExitsOnQuit`: wie unter
 * Windows (Standard: wie unter macOS und Linux). `shutdown` beendet jede noch
 * lebende PTY mit `host-lost`, wie der Port verspricht.
 */
export function fakePtyPort(options: FakePtyOptions & { waitsForExitsOnQuit?: boolean } = {}) {
  const spawned: FakePty[] = []
  /** Wie oft `warmUp`, `beginQuit` und `shutdown` gerufen wurden. */
  const calls = { warmUp: 0, beginQuit: 0, shutdown: 0 }
  const port: PtyPort = {
    spawn(request) {
      const pty = fakePty(request, options)
      spawned.push(pty)
      return pty
    },
    warmUp: () => void calls.warmUp++,
    beginQuit: () => void calls.beginQuit++,
    waitsForExitsOnQuit: options.waitsForExitsOnQuit ?? false,
    shutdown() {
      calls.shutdown++
      for (const pty of spawned) pty.exit({ kind: 'host-lost' })
    }
  }
  return {
    port,
    spawned,
    calls,
    /** Die zuletzt gestartete PTY. */
    last: (): FakePty => {
      const pty = spawned.at(-1)
      if (!pty) throw new Error('Keine PTY gestartet')
      return pty
    }
  }
}

/**
 * Nur die zwei frühen Fehler in E2E 07: Bei ConPTY kann die Ruhe bis zum
 * Prozessende schon für ein erstes Bild reichen. Daher die kurze Ausgabe
 * beim echten Ende vor allen weiteren Exit-Zuhörern zusammen ausliefern.
 * Der Adapter selbst meldet weiterhin Exit und Prozessnachweis.
 */
export function withEarlyAttachFailures(port: PtyPort, fixture: string): PtyPort {
  return {
    ...port,
    spawn(request) {
      const handle = port.spawn(request)
      const [script, , id] = request.args
      if (script !== fixture || (id !== 'scheitert01' && id !== 'scheitert02')) return handle

      const data = listeners<string>()
      let output = ''
      const subscription = handle.onData((chunk) => {
        output += chunk
      })
      handle.onExit(() => {
        subscription.dispose()
        if (output) data.emit(output)
      })
      return { ...handle, onData: data.add }
    }
  }
}
