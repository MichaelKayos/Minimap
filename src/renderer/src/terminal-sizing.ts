import type { HostInfo } from '../../shared/host'

export interface TerminalSize {
  cols: number
  rows: number
}

/** Wie ein Terminal seine Größe an die PTY gibt. Leer: wie bisher. */
export interface TerminalSizing {
  /** Höchstens eine neue Größe je so viele ms, die erste sofort, die letzte immer. */
  resizeIntervalMs?: number
  /** So lange höchstens vor dem Anhängen auf Schrift und ein ruhiges Layout warten. */
  layoutWaitMs?: number
}

/**
 * Unter Windows zeichnet `claude attach` bei jeder neuen Größe den ganzen
 * Bildschirm neu (rund 4 KB). Darum bekommt die PTY dort so selten wie möglich
 * eine neue Größe. Unter macOS bleibt es, wie es ist.
 */
export function terminalSizingFor(host: Pick<HostInfo, 'id'>): TerminalSizing {
  return host.id === 'win32' ? { resizeIntervalMs: 100, layoutWaitMs: 100 } : {}
}

export interface ResizeThrottle {
  /** Eine neue Größe des Terminals. */
  request(size: TerminalSize): void
  dispose(): void
}

/**
 * Gibt Größen an `send` weiter: nie eine leere, nie zweimal dieselbe. Mit
 * `intervalMs` kommt die erste einer Folge sofort, danach höchstens eine je
 * `intervalMs`, die letzte immer. `initial` ist die Größe, mit der die PTY
 * schon läuft.
 */
export function resizeThrottle(
  send: (size: TerminalSize) => void,
  intervalMs: number | undefined,
  initial?: TerminalSize
): ResizeThrottle {
  let sent = initial
  let pending: TerminalSize | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  function deliver(size: TerminalSize): void {
    if (sent && sent.cols === size.cols && sent.rows === size.rows) return
    sent = size
    send(size)
  }

  function rest(): void {
    timer = undefined
    if (!pending) return
    const size = pending
    pending = undefined
    deliver(size)
    // Auch nach der nachgereichten gilt die Pause, bevor die nächste kommt.
    timer = setTimeout(rest, intervalMs)
  }

  return {
    request(size) {
      if (size.cols <= 0 || size.rows <= 0) return
      if (intervalMs === undefined) return deliver(size)
      if (timer !== undefined) {
        pending = size
        return
      }
      deliver(size)
      timer = setTimeout(rest, intervalMs)
    },
    dispose() {
      clearTimeout(timer)
      timer = undefined
      pending = undefined
    }
  }
}
