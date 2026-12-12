const WINDOW_MS = 5 * 60_000
const MAX_RESTARTS = 5

/**
 * Ein Budget für den ganzen Helfer. Auch ein erst mit dem nächsten Terminal
 * versuchter Neustart zählt zu seinem tatsächlichen Zeitpunkt. Ist das Budget
 * beim Absturz erschöpft, öffnet nur „Neu verbinden“ die Sperre wieder.
 */
export function helperRestarts() {
  let first = true
  let attempts: number[] = []
  let blocked = false

  function recent(now: number): number[] {
    return attempts.filter((at) => now - at < WINDOW_MS)
  }

  return {
    get blocked() {
      return blocked
    },
    starting(now: number): void {
      if (!first) attempts = [...recent(now), now]
      first = false
    },
    lost(now: number): void {
      blocked = recent(now).length >= MAX_RESTARTS
    },
    reset(): void {
      first = true
      attempts = []
      blocked = false
    }
  }
}
