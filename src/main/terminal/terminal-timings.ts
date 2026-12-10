/**
 * Die Messpunkte eines Terminals für die Aufzeichnung (Diagnose): erste Ausgabe
 * und Ruhe des Bildschirms ab dem Start, Größenänderungen je Sekunde und die Zeit
 * vom Beenden bis zum Ende des Prozesses. `terminal-runtime.ts` meldet ihr seine
 * Ereignisse; ohne laufende Aufzeichnung kostet es nichts.
 */
import { timingSink } from '../../shared/util/timing'
import { settleDetector } from '../../shared/screen-settle'

/**
 * Zeiten eines Terminals für die Aufzeichnung: nur Zeiten, Zähler und Bytes,
 * nie Inhalte. Ohne laufende Aufzeichnung tut nichts davon etwas.
 */
export interface TerminalTimings {
  output(data: string): void
  resized(): void
  /** Die App beendet den Prozess. Gemessen wird ab dem ersten Mal. */
  killing(): void
  exited(): void
}

const NOTHING: TerminalTimings = { output() {}, resized() {}, killing() {}, exited() {} }

/** Größenänderungen werden je Sekunde gezählt. */
const RESIZE_WINDOW_MS = 1_000

/**
 * Beginnt mit dem Start der PTY. Startet ein Helfer sie erst noch, zählt ab
 * `ready`: Die Zeit des Helfers steht schon in `terminal:conpty-start`.
 */
export function terminalTimings(ready?: Promise<unknown>): TerminalTimings {
  const write = timingSink()
  if (!write) return NOTHING

  const span = (operation: string, from: number, extra: { bytes?: number; count?: number } = {}): void =>
    write({
      operation,
      startedAt: Date.now() - (performance.now() - from),
      durationMs: performance.now() - from,
      failed: false,
      ...extra
    })

  let start = performance.now()
  void ready?.then(() => {
    if (!firstOutput) start = performance.now()
  })
  let bytes = 0
  let firstOutput = false
  let ended = false
  const screen = settleDetector(() => span('terminal:settled', start, { bytes }))

  let resizes = 0
  let resizeStart = 0
  let resizeWindow: NodeJS.Timeout | undefined
  const flushResizes = (): void => {
    clearTimeout(resizeWindow)
    resizeWindow = undefined
    if (resizes) span('terminal:resize', resizeStart, { count: resizes })
    resizes = 0
  }

  let killStart: number | undefined

  return {
    output(data) {
      if (ended) return
      bytes += data.length
      if (!firstOutput) {
        firstOutput = true
        span('terminal:first-output', start, { bytes })
      }
      screen.receive(data)
    },
    resized() {
      if (ended) return
      if (!resizeWindow) {
        resizeStart = performance.now()
        resizeWindow = setTimeout(flushResizes, RESIZE_WINDOW_MS)
      }
      resizes++
    },
    killing() {
      killStart ??= performance.now()
    },
    exited() {
      if (ended) return
      ended = true
      screen.dispose()
      flushResizes()
      if (killStart !== undefined) span('terminal:kill', killStart)
    }
  }
}
