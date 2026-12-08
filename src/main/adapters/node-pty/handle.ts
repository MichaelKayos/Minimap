/**
 * Was beide node-pty-Adapter gleich machen: aus einem Terminal mit den
 * Ereignissen von node-pty einen `PtyHandle` mit den Zusagen des Ports.
 */
import type { Logger } from '../../ports/logger'
import type { PtyExit, PtyHandle } from '../../ports/pty'

type Disposable = ReturnType<PtyHandle['onData']>

export type KillMode = Parameters<PtyHandle['kill']>[0]

/** Das Ende, wie node-pty es meldet. */
export interface RawExit {
  exitCode: number
  signal?: number | undefined
}

/** Ein Terminal mit der Form von node-pty, ohne `kill`: Das bildet jeder Adapter selbst ab. */
interface RawPty {
  write(data: string): void
  resize(cols: number, rows: number): void
  onData(listener: (data: string) => void): unknown
  onExit(listener: (exit: RawExit) => void): unknown
}

interface HandleOptions {
  started: Promise<boolean>
  /** Schickt die Art des Beendens an den Prozess. Je Art höchstens einmal, `force` erst nach dem Start. */
  kill(mode: KillMode): void
  /** Macht aus dem Ende von node-pty die Fakten des Ports. */
  exitOf(raw: RawExit, facts: { beforeOutput: boolean; killed: boolean }): PtyExit
  log: Logger
}

/** Die Zuhörer eines Ereignisses. */
function listeners<T>() {
  const all = new Set<(value: T) => void>()
  return {
    add(listener: (value: T) => void): Disposable {
      all.add(listener)
      return { dispose: () => void all.delete(listener) }
    },
    emit(value: T): void {
      for (const listener of [...all]) listener(value)
    }
  }
}

export function ptyHandle(raw: RawPty, options: HandleOptions): PtyHandle {
  const { started, log } = options
  const data = listeners<string>()
  const exits = listeners<PtyExit>()
  const sent = new Set<KillMode>()
  let exited = false
  let hadOutput = false
  let killed = false

  const send = (mode: KillMode): void => {
    if (exited) return
    try {
      options.kill(mode)
    } catch (error) {
      log.error('Terminal beenden', error)
    }
  }

  raw.onData((text) => {
    if (exited) return
    hadOutput = true
    data.emit(text)
  })
  raw.onExit((exit) => {
    if (exited) return
    exited = true
    exits.emit(options.exitOf(exit, { beforeOutput: !hadOutput, killed }))
  })

  return {
    started,
    write(text) {
      if (!exited) raw.write(text)
    },
    resize(cols, rows) {
      if (exited) return
      try {
        raw.resize(cols, rows)
      } catch (error) {
        // Der Prozess kann gerade zu Ende gegangen sein.
        log.error('Größe des Terminals ändern', error)
      }
    },
    kill(mode) {
      if (exited || sent.has(mode)) return
      sent.add(mode)
      killed = true
      if (mode === 'force') void started.then((running) => running && send(mode))
      else send(mode)
    },
    onData: (listener) => data.add(listener),
    onExit: (listener) => exits.add(listener)
  }
}
