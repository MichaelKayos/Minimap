/**
 * Die Uhr eines Zustellers. Sie zeigt die Zeit des Rechners, geht aber nie zurück und bleibt nie stehen: Stellt jemand
 * die Uhr zurück, zählt die vergangene Zeit weiter. Sonst endeten Ruhefenster und Fristen erst, wenn die Uhr des
 * Rechners den alten Stand wieder erreicht.
 */
export function createSteadyClock(wall: () => number, elapsed: () => number) {
  let at = 0
  let mark = elapsed()
  return {
    now(): number {
      const current = elapsed()
      at = Math.max(wall(), at + Math.max(0, current - mark))
      mark = current
      return Math.floor(at)
    },
    /** Ein schon festgehaltener Zeitpunkt, hinter den die Uhr nicht zurückfällt. */
    notBefore(time: number): void {
      at = Math.max(at, time)
    }
  }
}
