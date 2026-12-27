/**
 * Flusskontrolle für die Ausgabe eines Terminals jeder Art (terminal/42, seit terminal/78 nicht nur Shells; Research
 * „Terminals einbetten“ Nr. 5, wie VS Code): Das Fenster bestätigt, wie viele
 * Zeichen sein Terminal verarbeitet hat. Liegen mehr als `high` unbestätigt
 * unterwegs, liest der Hauptprozess nicht mehr aus der PTY; unter `low` liest
 * er weiter. So wächst bei Ausgabe ohne Ende (`yes`) kein Rückstau, und ^C
 * kommt ohne Verzug an. Reine Logik; die Ziele bestimmt `terminal/21`.
 */
/** Darunter liest die PTY weiter; zugleich das größte Stück, das das Fenster zurückhält. */
const LOW_CHARS = 5_000

export const OUTPUT_FLOW = {
  /** Ab so vielen unbestätigten Zeichen hält die PTY an. */
  highChars: 100_000,
  /** Darunter liest sie weiter. */
  lowChars: LOW_CHARS,
  /**
   * So viele verarbeitete Zeichen sammelt das Fenster je Bestätigung. Höchstens
   * `lowChars`: Was es zurückhält (unter `ackChars`), muss unter `lowChars`
   * liegen, sonst bliebe eine angehaltene PTY für immer stehen.
   */
  ackChars: LOW_CHARS,
  /**
   * Verborgen bestätigt das Fenster schon beim Empfang, aber nur, solange xterm
   * höchstens so viele Zeichen noch nicht verarbeitet hat; darüber wieder erst
   * danach. So bleibt der Speicher begrenzt (xterm verwirft ab 50 MB).
   */
  hiddenBacklogChars: 5_000_000
} as const

/** Im Hauptprozess: zählt, was hinausging, und hält die PTY an oder lässt sie weiterlesen. */
export interface OutputFlow {
  sent(chars: number): void
  acked(chars: number): void
  /**
   * Das Fenster öffnet das Terminal neu oder ist weg (Neuladen, terminal/48):
   * Was das alte nicht bestätigt hat, bestätigt niemand mehr. Die Zählung
   * beginnt von vorn, und die PTY liest weiter: Ohne Fenster hält sie nicht an,
   * ein Dev-Server läuft weiter.
   */
  reset(): void
}

export function outputFlow(
  pty: { pause(): void; resume(): void },
  limits: { highChars: number; lowChars: number } = OUTPUT_FLOW
): OutputFlow {
  let unacked = 0
  let paused = false
  const resume = (): void => {
    paused = false
    pty.resume()
  }
  return {
    sent(chars) {
      unacked += chars
      if (paused || unacked <= limits.highChars) return
      paused = true
      pty.pause()
    },
    acked(chars) {
      unacked = Math.max(0, unacked - chars)
      if (paused && unacked < limits.lowChars) resume()
    },
    reset() {
      unacked = 0
      if (paused) resume()
    }
  }
}

/** Im Fenster: wann es Ausgabe bestätigt. */
interface OutputAcks {
  /**
   * Ein Stück kam an und geht an xterm. Der Rückruf gehört an `write`: Er
   * meldet, dass xterm es verarbeitet hat. Sichtbar bestätigt erst er.
   * Verborgen (`visible` false) bestätigt schon der Empfang: Die Zeitgeber eines
   * verborgenen Fensters laufen gebremst, und sonst liefe das Programm der Shell
   * so langsam wie sie.
   */
  received(chars: number, visible: boolean): () => void
  /** Das Fenster wird verborgen: Was xterm noch verarbeitet, gilt als verarbeitet. */
  hidden(): void
}

/** Jedes Stück wird genau einmal bestätigt, gesammelt in Stücken ab `ackChars`. */
export function outputAcks(
  ack: (chars: number) => void,
  limits: { ackChars: number; hiddenBacklogChars: number } = OUTPUT_FLOW
): OutputAcks {
  /** Verarbeitet, noch nicht bestätigt. */
  let pending = 0
  /** An xterm gegeben, von xterm noch nicht verarbeitet. */
  let queued = 0
  /** Die Stücke, die erst ihr Rückruf bestätigt. */
  const waiting = new Set<{ chars: number }>()
  const count = (chars: number): void => {
    pending += chars
    if (pending < limits.ackChars) return
    ack(pending)
    pending = 0
  }
  return {
    received(chars, visible) {
      queued += chars
      const chunk = { chars }
      if (!visible && queued <= limits.hiddenBacklogChars) count(chars)
      else waiting.add(chunk)
      return () => {
        queued -= chars
        if (waiting.delete(chunk)) count(chars)
      }
    },
    hidden() {
      for (const chunk of waiting) pending += chunk.chars
      waiting.clear()
      if (pending === 0) return
      ack(pending)
      pending = 0
    }
  }
}
