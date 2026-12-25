/**
 * Von selbst bald noch einmal fragen (AGENT-N2, AGENT-35): Was gerade nicht festzustellen war, etwa während eines
 * Commits, fragt der Aufrufer in wachsenden Abständen erneut, höchstens alle 30 s.
 */
const FIRST_MS = 1_000
const LONGEST_MS = 30_000
/** Eine gute halbe Stunde: Danach wartet, wer ohnehin geweckt wird, auf das nächste Ereignis. */
const HALF_HOUR = 70

export interface Retry {
  /** Fragt bald erneut; steht schon ein Termin fest oder sind die Versuche verbraucht, ändert sich nichts. */
  later(): void
  /** Die Frage ist beantwortet, oder es gibt ein neues Ereignis: Die Versuche zählen wieder von vorn. */
  reset(): void
  /** Kein Termin mehr, bis zum nächsten `later`. */
  stop(): void
}

/** `attempts`: So oft fragt `later` höchstens; `Infinity` für den, den sonst nichts mehr weckt. */
export function createRetry(run: () => void, attempts = HALF_HOUR): Retry {
  let made = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  return {
    later() {
      if (timer || made >= attempts) return
      timer = setTimeout(
        () => {
          timer = undefined
          run()
        },
        Math.min(FIRST_MS * 2 ** made++, LONGEST_MS)
      )
      // Im Browser ist der Termin eine Zahl; in Node hält er den Prozess nicht am Leben.
      if (typeof timer === 'object') timer.unref()
    },
    reset() {
      made = 0
    },
    stop() {
      clearTimeout(timer)
      timer = undefined
      made = 0
    }
  }
}
