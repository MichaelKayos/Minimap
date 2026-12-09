/**
 * Was mit der Ausgabe eines Terminals geschieht, bevor sie ans Fenster geht,
 * auf allen Systemen gleich: bündeln (`outputBatcher`) und, beim Start über
 * die Login-Shell, alles vor der Startmarke wegschneiden (`afterMarker`).
 * Keine Flusskontrolle: Die Entscheidung dazu steht in `terminal/21`.
 */

export interface OutputFilter {
  /** Für jedes Stück Ausgabe aus dem Terminal. */
  receive(data: string): void
  /**
   * Gibt das Zurückgehaltene doch noch aus, falls der Befehl nie anfängt: Dann
   * steht darin der Fehler oder eine Rückfrage der Shell.
   */
  release(): void
}

/**
 * So viel hält der Filter vor der Marke höchstens zurück, das Ende davon: Darin
 * steht, was die Shell zuletzt sagte, etwa ein Fehler oder eine Rückfrage.
 */
export const HELD_LIMIT = 64 * 1024

/** Das Ende von `text`, höchstens `limit` Einheiten, ohne halbes Zeichen am Anfang. */
function tail(text: string, limit: number): string {
  if (text.length <= limit) return text
  const rest = text.slice(-limit)
  const first = rest.charCodeAt(0)
  return first >= 0xdc00 && first <= 0xdfff ? rest.slice(1) : rest
}

/** Hält die Ausgabe zurück, bis die Marke kommt, und verwirft alles bis dahin. */
function afterMarker(marker: string, forward: (data: string) => void): OutputFilter {
  /** `undefined`, sobald nichts mehr zurückgehalten wird. */
  let held: string | undefined = ''
  return {
    receive(data) {
      if (held === undefined) return forward(data)
      held += data
      const start = held.indexOf(marker)
      if (start < 0) {
        held = tail(held, HELD_LIMIT)
        return
      }
      const rest = held.slice(start + marker.length)
      held = undefined
      if (rest) forward(rest)
    },
    release() {
      if (held) forward(held)
      held = undefined
    }
  }
}

/** Ohne Shell beginnt die Ausgabe direkt beim Programm. */
const passThrough = (forward: (data: string) => void): OutputFilter => ({ receive: forward, release() {} })

/**
 * Der Filter zu einem Terminal-Befehl: Mit Startmarke (Start über die
 * Login-Shell) fällt alles davor weg, ohne geht alles durch.
 */
export function startFilter(startMarker: string | null, forward: (data: string) => void): OutputFilter {
  return startMarker === null ? passThrough(forward) : afterMarker(startMarker, forward)
}

/** Takt des Bündlers auf allen Systemen (Feinschliff 08). */
export const OUTPUT_BATCH_MS = 5

/** Zeitgeber für den Bündler; Tests geben eigene. */
export interface BatchTimers {
  set(run: () => void, milliseconds: number): unknown
  clear(handle: unknown): void
}

/** Zur Zeit des Aufrufs gelesen, damit falsche Zeitgeber in Tests greifen. */
const globalTimers: BatchTimers = {
  set: (run, milliseconds) => setTimeout(run, milliseconds),
  clear: (handle) => clearTimeout(handle as Parameters<typeof clearTimeout>[0])
}

export interface OutputBatcher {
  /** Ein Stück Ausgabe aus dem Terminal. */
  push(data: string): void
  /** Das Terminal endet: Was noch wartet, geht sofort, auch eine Zeichenhälfte. */
  end(): void
}

/** Endet mit der ersten Hälfte eines Zeichens aus zwei UTF-16-Einheiten: Die zweite kommt noch. */
function endsInHalf(text: string): boolean {
  const last = text.charCodeAt(text.length - 1)
  return last >= 0xd800 && last <= 0xdbff
}

/**
 * Bündeln (Feinschliff 08): Das erste Stück nach einer Pause geht sofort, was
 * danach kommt, sammelt der Bündler `milliseconds` lang und schickt es als ein
 * Stück. Eine Zeichenhälfte am Ende wartet auf das nächste Stück.
 */
export function outputBatcher(
  send: (data: string) => void,
  milliseconds: number,
  timers: BatchTimers = globalTimers
): OutputBatcher {
  let pending = ''
  let timer: unknown
  let waiting = false

  /** Schickt das Gesammelte. Außer am Ende wartet eine Zeichenhälfte. `true`: Es ging etwas. */
  function flush(final: boolean): boolean {
    let data = pending
    pending = ''
    if (!final && endsInHalf(data)) {
      pending = data.slice(-1)
      data = data.slice(0, -1)
    }
    if (!data) return false
    send(data)
    return true
  }

  const tick = (): void => {
    waiting = false
    // Nur neu stellen, wenn etwas ging: Eine wartende Zeichenhälfte geht mit dem
    // nächsten Stück, das ohne Timer sofort gesendet wird (Nachlauf 02).
    if (flush(false)) schedule()
  }

  function schedule(): void {
    waiting = true
    timer = timers.set(tick, milliseconds)
  }

  return {
    push(data) {
      pending += data
      // Nach einer Pause sofort: Das Echo eines Tastendrucks wartet nicht. Unter
      // Windows feuert ein Timer frühestens nach rund 15 ms.
      if (waiting) return
      flush(false)
      schedule()
    },
    end() {
      if (waiting) timers.clear(timer)
      waiting = false
      flush(true)
    }
  }
}
