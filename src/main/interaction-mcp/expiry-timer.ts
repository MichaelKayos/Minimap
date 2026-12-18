/**
 * Der Zeitgeber des Ablaufs (Q37): Er weckt zum frühesten Ablaufdatum einer
 * offenen Frage (`nextExpiry`) und lässt dann alle fälligen ablaufen
 * (`expireDue`). Bleibt danach eine fällige offen, weil der Speicher den
 * Ablauf nicht aufnahm, versucht er es mit wachsendem Abstand wieder (1 s,
 * 2 s, 4 s … höchstens eine Minute), nie mit 0 ms. Ein gelungener Durchlauf
 * setzt den Abstand zurück. Auch ein `schedule` nach einer anderen Änderung
 * hält den Abstand ein.
 */
const FIRST_RETRY_MS = 1_000
const MAX_RETRY_MS = 60_000

interface ExpiryTimerParts {
  now(): number
  /** Das früheste Ablaufdatum einer offenen Frage; `undefined`, wenn keine eines hat. */
  nextExpiry(): number | undefined
  /** Lässt alle fälligen ablaufen; `false`, wenn eine fällige offen blieb. */
  expireDue(): boolean
}

export function createExpiryTimer(parts: ExpiryTimerParts) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let failures = 0
  let retryAt = 0

  function fire(): void {
    timer = undefined
    if (parts.expireDue()) {
      failures = 0
      retryAt = 0
    } else {
      failures++
      retryAt = parts.now() + Math.min(FIRST_RETRY_MS * 2 ** (failures - 1), MAX_RETRY_MS)
    }
    schedule()
  }

  function schedule(): void {
    clearTimeout(timer)
    timer = undefined
    const next = parts.nextExpiry()
    if (next === undefined) return
    timer = setTimeout(fire, Math.max(next, retryAt) - parts.now())
    timer.unref?.()
  }

  return {
    schedule,
    dispose(): void {
      clearTimeout(timer)
      timer = undefined
    }
  }
}
