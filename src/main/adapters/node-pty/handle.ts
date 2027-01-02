/**
 * Was beide node-pty-Adapter gleich machen: aus einem Terminal mit den
 * Ereignissen von node-pty einen `PtyHandle` mit den Zusagen des Ports.
 */
import type { Disposable } from '../../ports/disposable'
import type { Logger } from '../../ports/logger'
import type { PtyExit, PtyHandle, PtyProcess, PtyProcessEnd, TreeAge } from '../../ports/pty'

export type KillMode = Parameters<PtyHandle['kill']>[0]

/**
 * Ein Terminal mit der Form von node-pty, ohne `kill`: Das bildet jeder Adapter
 * selbst ab. `E`: wie es sein Ende meldet.
 */
interface RawPty<E> {
  write(data: string): void
  resize(cols: number, rows: number): void
  pause(): void
  resume(): void
  onData(listener: (data: string) => void): unknown
  onExit(listener: (exit: E) => void): unknown
}

interface HandleOptions<E> {
  pid?(): number | undefined
  onPid?(report: (pid: number) => void): void
  started: Promise<boolean>
  /** Schickt die Art des Beendens an den Prozess. Je Art höchstens einmal, `force` erst nach dem Start. */
  kill(mode: KillMode, manual?: boolean): void
  /** Macht aus dem gemeldeten Ende die Fakten des Ports. */
  exitOf(raw: E, facts: { beforeOutput: boolean; killed: boolean }): PtyExit
  /** Die Prozesse unter dem Prozess, solange er läuft (terminal/49, terminal/74); `undefined`: nicht feststellbar. */
  tree(age: TreeAge): Promise<readonly PtyProcess[] | undefined>
  log: Logger
}

/** Ruft einen Zuhörer; wirft er, steht das im Protokoll, und die anderen hören trotzdem. */
function call<T>(listener: (value: T) => void, value: T, log: Logger): void {
  try {
    listener(value)
  } catch (error) {
    log.error('Zuhörer eines Terminals', error)
  }
}

/** Die Zuhörer eines Ereignisses. */
function listeners<T>(log: Logger) {
  const all = new Set<(value: T) => void>()
  return {
    add(listener: (value: T) => void): Disposable {
      all.add(listener)
      return { dispose: () => void all.delete(listener) }
    },
    emit(value: T): void {
      for (const listener of [...all]) call(listener, value, log)
    }
  }
}

/** Ein Handle und, nur für den Adapter, sein Ende von außen. */
interface AdapterPty {
  readonly handle: PtyHandle
  /** Beendet den Handle mit `exit`, falls er nicht schon geendet hat. */
  end(exit: PtyExit, processEnd?: PtyProcessEnd): void
}

export function ptyHandle<E>(raw: RawPty<E>, options: HandleOptions<E>): AdapterPty {
  const { started, log } = options
  const data = listeners<string>(log)
  const exits = listeners<{ exit: PtyExit; processEnd?: PtyProcessEnd }>(log)
  const sent = new Set<KillMode>()
  /** Das Ende, sobald es feststeht; spätere Zuhörer bekommen es nachgeliefert. */
  let ending: { exit: PtyExit; processEnd?: PtyProcessEnd } | undefined
  let hadOutput = false
  let killed = false
  let paused = false

  /**
   * Pause und Weiterlesen; ein Fehler steht im Protokoll, weil der Prozess
   * gerade enden kann. Nach dem ersten `kill` hält nichts mehr an: Das Ende käme nie an.
   */
  const flow = (pause: boolean): void => {
    if (ending || paused === pause || (pause && killed)) return
    paused = pause
    try {
      if (pause) raw.pause()
      else raw.resume()
    } catch (error) {
      log.error('Ausgabe des Terminals anhalten', error)
    }
  }

  const send = (mode: KillMode, manual?: boolean): void => {
    if (ending) return
    try {
      if (manual) options.kill(mode, true)
      else options.kill(mode)
    } catch (error) {
      log.error('Terminal beenden', error)
    }
  }

  const end = (exit: PtyExit, processEnd?: PtyProcessEnd): void => {
    if (ending) return
    ending = { exit, ...(processEnd && { processEnd }) }
    exits.emit(ending)
  }

  raw.onData((text) => {
    if (ending) return
    hadOutput = true
    data.emit(text)
  })
  raw.onExit((exit) => {
    if (ending) return
    const observed = options.exitOf(exit, { beforeOutput: !hadOutput, killed })
    end(observed, observed.kind === 'exited' ? 'root-exited' : undefined)
  })

  const handle: PtyHandle = {
    ...(options.pid && { pid: options.pid }),
    ...(options.onPid && { onPid: options.onPid }),
    started,
    write(text) {
      if (!ending) raw.write(text)
    },
    resize(cols, rows) {
      if (ending) return
      try {
        raw.resize(cols, rows)
      } catch (error) {
        // Der Prozess kann gerade zu Ende gegangen sein.
        log.error('Größe des Terminals ändern', error)
      }
    },
    pause: () => flow(true),
    resume: () => flow(false),
    kill(mode, manual) {
      if (ending || sent.has(mode)) return
      sent.add(mode)
      killed = true
      // Ein angehaltenes Terminal läse sein Ende nicht.
      flow(false)
      if (mode === 'force') void started.then((running) => running && send(mode))
      else send(mode, manual)
    },
    async tree(age = 'fresh') {
      if (ending) return []
      try {
        return await options.tree(age)
      } catch (error) {
        log.error('Prozesse unter dem Terminal', error)
        return undefined
      }
    },
    onData: (listener) => data.add(listener),
    onExit(listener) {
      const notify = ({ exit, processEnd }: NonNullable<typeof ending>): void => listener(exit, processEnd)
      if (!ending) return exits.add(notify)
      // Nachgeliefert, nie während des Aufrufs: Der Aufrufer ist dann fertig angemeldet.
      const exit = ending
      let active = true
      queueMicrotask(() => {
        if (active) call(notify, exit, log)
      })
      return { dispose: () => void (active = false) }
    }
  }
  return { handle, end }
}

/** Ein Handle für eine PTY, die sich nicht anlegen ließ: `started` ist false, das Ende `open-failed`. */
export function openFailedPty(error: unknown, log: Logger, processEnd?: 'never-started'): PtyHandle {
  log.error('Terminal öffnen', error)
  return unstartedPty({ kind: 'open-failed', error: String(error) }, log, processEnd)
}

/** Auch wenn der Helfer gesperrt ist, bekommt jeder Aufrufer einen Handle und genau ein Ende. */
export function unstartedPty(exit: PtyExit, log: Logger, processEnd?: 'never-started'): PtyHandle {
  const { handle, end } = ptyHandle<never>(
    { write() {}, resize() {}, pause() {}, resume() {}, onData() {}, onExit() {} },
    { started: Promise.resolve(false), kill() {}, exitOf: (raw) => raw, tree: async () => [], log }
  )
  end(exit, processEnd)
  return handle
}
