/** Was xterm.js auf DA1 antwortet: VT100 mit erweiterten Optionen. */
export const DA1_ANSWER = '\u001b[?1;2c'

/** So lange darf die Oberfläche für ihre Antwort brauchen. */
const ANSWER_AFTER_MS = 150
/** Eine noch spätere Antwort der Oberfläche gilt nicht mehr dieser Abfrage. */
const DROP_LATE_ANSWER_MS = 5_000

// eslint-disable-next-line no-control-regex -- Abfrage und Antwort sind Steuerfolgen.
const DA1_QUERY = /^\u001b\[0?c/
// eslint-disable-next-line no-control-regex -- wie oben
const DA1_REPLY = /\u001b\[\?[\d;]*c/

export interface Da1Responder {
  /** Ausgabe der PTY, auf dem Weg zur Oberfläche. */
  output(data: string): void
  /** Eingabe der Oberfläche, auf dem Weg zur PTY. Gibt zurück, was ankommen soll. */
  input(data: string): string
}

/**
 * Das mitgelieferte ConPTY fragt beim Start DA1 (`ESC[c`) und wartet bis zu
 * 3 s auf die Antwort, bevor das Programm Ausgabe bekommt (node-pty #894).
 * xterm.js antwortet von selbst, in einem Fenster im Hintergrund aber
 * womöglich spät. Dann antwortet der Helfer und verwirft die späte Antwort
 * der Oberfläche, damit sie nicht als Eingabe beim Programm landet.
 */
export function da1Responder(writeToPty: (data: string) => void): Da1Responder {
  let first = true
  let waiting: ReturnType<typeof setTimeout> | undefined
  let dropUntil = 0

  return {
    output(data) {
      if (!first) return
      first = false
      // Die Abfrage ist das erste, was das ConPTY schickt.
      if (!DA1_QUERY.test(data)) return
      waiting = setTimeout(() => {
        waiting = undefined
        dropUntil = Date.now() + DROP_LATE_ANSWER_MS
        writeToPty(DA1_ANSWER)
      }, ANSWER_AFTER_MS)
    },
    input(data) {
      if (waiting && DA1_REPLY.test(data)) {
        clearTimeout(waiting)
        waiting = undefined
        return data
      }
      if (dropUntil && Date.now() <= dropUntil && DA1_REPLY.test(data)) {
        dropUntil = 0
        return data.replace(DA1_REPLY, '')
      }
      return data
    }
  }
}
