/**
 * Sammelt Meldungen eine Weile und ruft dann einmal `run`. Für die Aufrufer
 * des Ports `FileWatcher`, der selbst nichts zusammenfasst.
 */
export interface Collector {
  /** Eine Meldung: `run` kommt nach der Sammelzeit. */
  touch(): void
  /** Was wartet, verfällt. */
  cancel(): void
}

interface CollectOptions {
  /**
   * `false` (Standard): Die erste Meldung startet die Sammelzeit, weitere
   * schließen sich an. So kommt auch bei ständigen Meldungen etwas an.
   * `true`: Jede Meldung beginnt die Sammelzeit neu; `run` erst nach Ruhe.
   */
  restart?: boolean
}

/** `ms`: die Sammelzeit, auch je Meldung neu berechnet. */
export function collect(
  ms: number | (() => number),
  run: () => void,
  { restart = false }: CollectOptions = {}
): Collector {
  let timer: ReturnType<typeof setTimeout> | undefined
  const fire = (): void => {
    timer = undefined
    run()
  }
  return {
    touch() {
      if (timer !== undefined) {
        if (!restart) return
        clearTimeout(timer)
      }
      timer = setTimeout(fire, typeof ms === 'number' ? ms : ms())
    },
    cancel() {
      clearTimeout(timer)
      timer = undefined
    }
  }
}
