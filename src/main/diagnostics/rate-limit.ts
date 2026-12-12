/**
 * Eine feste Grenze je Zeitfenster, etwa für Meldungen aus einem Fenster der
 * Oberfläche. Ohne Electron, damit es sich prüfen lässt.
 */
interface RateLimit {
  /**
   * `allowed`: ob dieses Ereignis zählt. `droppedBefore`: wie viele im
   * abgelaufenen Zeitfenster verworfen wurden, einmal beim ersten danach.
   */
  take(now: number): { allowed: boolean; droppedBefore: number }
}

export function rateLimit(limit: number, windowMs: number): RateLimit {
  let start = -Infinity
  let count = 0
  let dropped = 0
  return {
    take(now) {
      let droppedBefore = 0
      if (now - start >= windowMs) {
        droppedBefore = dropped
        start = now
        count = 0
        dropped = 0
      }
      if (count >= limit) {
        dropped++
        return { allowed: false, droppedBefore }
      }
      count++
      return { allowed: true, droppedBefore }
    }
  }
}
