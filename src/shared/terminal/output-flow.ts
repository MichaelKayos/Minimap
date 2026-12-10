/**
 * Flusskontrolle für die Ausgabe einer Shell (terminal/42, Research
 * „Terminals einbetten“ Nr. 5, wie VS Code): Das Fenster bestätigt, wie viele
 * Zeichen sein Terminal verarbeitet hat. Liegen mehr als `high` unbestätigt
 * unterwegs, liest der Hauptprozess nicht mehr aus der PTY; unter `low` liest
 * er weiter. So wächst bei Ausgabe ohne Ende (`yes`) kein Rückstau, und ^C
 * kommt ohne Verzug an. Reine Logik; die Ziele bestimmt `terminal/21`.
 */
export const OUTPUT_FLOW = {
  /** Ab so vielen unbestätigten Zeichen hält die PTY an. */
  highChars: 100_000,
  /** Darunter liest sie weiter. */
  lowChars: 5_000,
  /** So viele verarbeitete Zeichen sammelt das Fenster je Bestätigung. */
  ackChars: 5_000
} as const

/** Im Hauptprozess: zählt, was hinausging, und hält die PTY an oder lässt sie weiterlesen. */
export interface OutputFlow {
  sent(chars: number): void
  acked(chars: number): void
  /**
   * Das Fenster ist weg oder neu (Neuladen, terminal/48): Was es noch nicht
   * bestätigt hat, bestätigt es nie mehr. Die Zählung beginnt von vorn, und die
   * PTY liest weiter: Ohne Fenster hält sie nicht an, ein Dev-Server läuft weiter.
   */
  reset(): void
}

export function outputFlow(
  pty: { pause(): void; resume(): void },
  limits: { highChars: number; lowChars: number } = OUTPUT_FLOW
): OutputFlow {
  let unacked = 0
  let paused = false
  return {
    sent(chars) {
      unacked += chars
      if (paused || unacked <= limits.highChars) return
      paused = true
      pty.pause()
    },
    acked(chars) {
      unacked = Math.max(0, unacked - chars)
      if (!paused || unacked >= limits.lowChars) return
      paused = false
      pty.resume()
    },
    reset() {
      unacked = 0
      if (!paused) return
      paused = false
      pty.resume()
    }
  }
}

/** Im Fenster: sammelt verarbeitete Zeichen und bestätigt sie in Stücken von `every`. */
export function ackCounter(
  ack: (chars: number) => void,
  every: number = OUTPUT_FLOW.ackChars
): (chars: number) => void {
  let pending = 0
  return (chars) => {
    pending += chars
    if (pending < every) return
    ack(pending)
    pending = 0
  }
}
