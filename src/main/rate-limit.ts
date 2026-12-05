/**
 * Eine feste Grenze je Zeitfenster, etwa für Meldungen aus einem Fenster der
 * Oberfläche. Ohne Electron, damit es sich prüfen lässt.
 */
export interface RateLimit {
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

/** Je Schlüssel (etwa je Fenster) eine eigene Grenze; fällt mit dem Schlüssel weg. */
export function rateLimitPer<Key extends object>(limit: number, windowMs: number): (key: Key) => RateLimit {
  const limits = new WeakMap<Key, RateLimit>()
  return (key) => {
    let found = limits.get(key)
    if (!found) {
      found = rateLimit(limit, windowMs)
      limits.set(key, found)
    }
    return found
  }
}
