/**
 * Ein `PtyHandle` und ein `PtyPort` für Tests: Der Test bestimmt Start,
 * Ausgabe und Ende und liest, was ankam.
 */
import type { PtyExit, PtyHandle, PtyPort, PtySpawnRequest } from '../../src/main/ports/pty'

type Disposable = ReturnType<PtyHandle['onData']>

type KillMode = Parameters<PtyHandle['kill']>[0]

export interface FakePty extends PtyHandle {
  readonly request: PtySpawnRequest
  readonly written: string[]
  readonly resized: Array<[number, number]>
  /** Jeder Aufruf von `kill`, auch die ohne Wirkung. */
  readonly kills: KillMode[]
  /** Startet die PTY; bis dahin wartet `started`. */
  start(running?: boolean): void
  output(text: string): void
  /** Beendet die PTY. Ohne Angabe: `exited` mit Code 0. */
  exit(exit?: Partial<Extract<PtyExit, { kind: 'exited' }>> | PtyExit): void
  readonly exited: boolean
}

function listeners<T>() {
  const all = new Set<(value: T) => void>()
  return {
    add(listener: (value: T) => void): Disposable {
      all.add(listener)
      return { dispose: () => void all.delete(listener) }
    },
    emit: (value: T) => [...all].forEach((listener) => listener(value))
  }
}

export interface FakePtyOptions {
  /** Ob `started` sofort `true` ist, wie unter Unix. Sonst ruft der Test `start()`. */
  startedAtOnce?: boolean
  /** Was `kill` tut, etwa das Terminal beenden. */
  onKill?(pty: FakePty, mode: KillMode): void
}

export function fakePty(request: PtySpawnRequest, options: FakePtyOptions = {}): FakePty {
  const data = listeners<string>()
  const exits = listeners<PtyExit>()
  let markStarted!: (running: boolean) => void
  const started = new Promise<boolean>((resolve) => (markStarted = resolve))
  let exited = false
  let hadOutput = false
  const pty: FakePty = {
    request,
    written: [],
    resized: [],
    kills: [],
    started,
    get exited() {
      return exited
    },
    start: (running = true) => markStarted(running),
    output(text) {
      if (exited) return
      hadOutput = true
      data.emit(text)
    },
    exit(exit = {}) {
      if (exited) return
      exited = true
      markStarted(false)
      const other = (value: typeof exit): value is Exclude<PtyExit, { kind: 'exited' }> =>
        value.kind !== undefined && value.kind !== 'exited'
      exits.emit(other(exit)
        ? exit
        : { beforeOutput: !hadOutput, killed: pty.kills.length > 0, code: 0, ...exit, kind: 'exited' })
    },
    write(text) {
      if (!exited) pty.written.push(text)
    },
    resize(cols, rows) {
      if (!exited) pty.resized.push([cols, rows])
    },
    kill(mode) {
      pty.kills.push(mode)
      options.onKill?.(pty, mode)
    },
    onData: (listener) => data.add(listener),
    onExit: (listener) => exits.add(listener)
  }
  if (options.startedAtOnce ?? true) markStarted(true)
  return pty
}

/**
 * Ein Port, der jede gestartete PTY aufhebt. `waitsForExitsOnQuit`: wie unter
 * Windows (Standard: wie unter macOS und Linux).
 */
export function fakePtyPort(options: FakePtyOptions & { waitsForExitsOnQuit?: boolean } = {}) {
  const spawned: FakePty[] = []
  /** Wie oft `warmUp` und `shutdown` gerufen wurden. */
  const calls = { warmUp: 0, shutdown: 0 }
  const port: PtyPort = {
    spawn(request) {
      const pty = fakePty(request, options)
      spawned.push(pty)
      return pty
    },
    warmUp: () => void calls.warmUp++,
    waitsForExitsOnQuit: options.waitsForExitsOnQuit ?? false,
    shutdown: () => void calls.shutdown++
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
