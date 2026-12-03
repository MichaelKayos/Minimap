/** So lange ohne neue Ausgabe, dann steht das Bild. */
export const SETTLE_QUIET_MS = 150
/** Nach dem Ende einer synchronisierten Ausgabe reicht weniger Ruhe. */
export const SETTLE_AFTER_SYNC_MS = 50
/** Spätestens dann wird gezeigt, was da ist, auch wenn weiter Ausgabe kommt. */
export const SETTLE_AT_MOST_MS = 2_000

/** Ende einer synchronisierten Ausgabe (DEC-Modus 2026). */
const SYNC_END = '\u001b[?2026l'

export interface SettleDetector {
  receive(data: string): void
  dispose(): void
}

/**
 * Meldet einmal, wann das Bild eines Terminals steht: nach dem ersten Stück
 * Ausgabe 150 ms Ruhe, oder 50 ms Ruhe nach dem Ende einer synchronisierten
 * Ausgabe, spätestens 2 s nach dem ersten Stück.
 */
export function settleDetector(onSettled: () => void): SettleDetector {
  let quiet: ReturnType<typeof setTimeout> | undefined
  let atMost: ReturnType<typeof setTimeout> | undefined
  let done = false
  // Die Folge kann über zwei Stücke verteilt ankommen.
  let tail = ''

  function stop(): void {
    done = true
    clearTimeout(quiet)
    clearTimeout(atMost)
  }

  function settle(): void {
    if (done) return
    stop()
    onSettled()
  }

  return {
    receive(data) {
      if (done) return
      atMost ??= setTimeout(settle, SETTLE_AT_MOST_MS)
      const seen = tail + data
      tail = seen.slice(-(SYNC_END.length - 1))
      clearTimeout(quiet)
      quiet = setTimeout(settle, seen.includes(SYNC_END) ? SETTLE_AFTER_SYNC_MS : SETTLE_QUIET_MS)
    },
    dispose: stop
  }
}
