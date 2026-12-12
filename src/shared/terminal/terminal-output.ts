/**
 * Was mit der Ausgabe eines Terminals geschieht, bevor sie ans Fenster geht,
 * auf allen Systemen gleich: bündeln (`outputBatcher`) und, beim Start über
 * die Login-Shell, alles vor der Startmarke wegschneiden (`afterMarker`).
 * Keine Flusskontrolle: Die Entscheidung dazu steht in `terminal/21`.
 */
import { terminalStreamBoundary } from './stream-boundary'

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

/** Der Anfang der beiden Folgen mit genau dem Parameter 25; dahinter `l` (verbergen) oder `h` (zeigen). */
const CURSOR_VISIBILITY = '\x1b[?25'
const C1_CURSOR_VISIBILITY = '\x9b?25'
const HIDE_CURSOR = `${CURSOR_VISIBILITY}l`
/** So lange darf die Schreibmarke verborgen sein, ohne dass man es sieht. Claude Code zeigt sie nach 100 ms wieder. */
const HIDE_AFTER_MS = 150

interface CursorCommand {
  data: string
  kind: 'h' | 'l'
  c1: boolean
}

/** Unterscheidet eine vollständige Cursorfolge vom noch offenen Anfang am Stückende. */
function cursorAt(text: string, at: number, code: number): CursorCommand | { prefix: string } | undefined {
  const intro = code === 0x1b ? CURSOR_VISIBILITY : code === 0x9b ? C1_CURSOR_VISIBILITY : undefined
  if (!intro) return undefined
  const data = text.slice(at, at + intro.length + 1)
  if (intro.startsWith(data)) return { prefix: data }
  const kind = data.at(-1)
  if ((kind === 'h' || kind === 'l') && data.slice(0, -1) === intro) return { data, kind, c1: code === 0x9b }
}

/**
 * Eine ruhige Schreibmarke (terminal/26): Claude Code verbirgt sie bei jedem
 * Bild und zeigt sie erst 100 ms später wieder. Das sah aus wie ein
 * unregelmäßiges Blinken, und beim Tippen kam die Marke erst nach dem Zeichen.
 * Ein Verbergen geht darum erst weiter, wenn nach `HIDE_AFTER_MS` kein Zeigen
 * kam; kommt es vorher, fallen beide weg. Ein fälliges Verbergen wartet
 * bei geteilter Ausgabe bis zur nächsten Grenze zwischen vollständigen Folgen.
 * Alle anderen Folgen gehen unverändert durch.
 */
export function steadyCursor(send: (data: string) => void, timers: BatchTimers = globalTimers): OutputBatcher {
  /** Was das Terminal zuletzt bekommen hat. */
  let shown = true
  const boundary = terminalStreamBoundary()
  /** Ein am Stückende noch nicht eindeutig erkennbares Cursor-Kommando. */
  let prefix = ''
  let timer: unknown
  let pending: 'idle' | 'waiting' | 'due' = 'idle'

  const release = (): void => {
    pending = 'idle'
    shown = false
    send(HIDE_CURSOR)
  }

  function releaseWhenSafe(): void {
    if (pending === 'due' && !prefix && boundary.atBoundary()) release()
  }

  function cancel(): void {
    if (pending === 'waiting') timers.clear(timer)
    pending = 'idle'
  }

  function keepAtBoundary(kind: CursorCommand['kind']): boolean {
    if (kind === 'l') {
      if (!shown) return true
      if (pending === 'idle') {
        pending = 'waiting'
        timer = timers.set(() => {
          pending = 'due'
          releaseWhenSafe()
        }, HIDE_AFTER_MS)
      }
      return false
    }
    if (pending !== 'idle') {
      cancel()
      return false
    }
    shown = true
    return true
  }

  /** Eine nur durchgereichte Cursorfolge verwirft trotzdem ein älteres Verbergen. */
  function keep({ data, kind, c1 }: CursorCommand): boolean {
    if (!c1 && boundary.atBoundary()) return keepAtBoundary(kind)
    cancel()
    shown = kind === 'h'
    for (const char of data) boundary.read(char.charCodeAt(0))
    return true
  }

  return {
    push(data) {
      const text = prefix + data
      prefix = ''
      let out = ''
      let from = 0
      for (let at = 0; at < text.length;) {
        const code = text.charCodeAt(at)
        const command = cursorAt(text, at, code)
        if (!command) {
          boundary.read(code)
          at++
          continue
        }
        if ('prefix' in command) {
          prefix = command.prefix
          break
        }
        if (!keep(command)) {
          out += text.slice(from, at)
          from = at + command.data.length
        }
        at += command.data.length
      }
      out += text.slice(from, text.length - prefix.length)
      if (out) send(out)
      releaseWhenSafe()
    },
    end() {
      const releasePending = pending !== 'idle' && !prefix && boundary.atBoundary()
      cancel()
      if (releasePending) release()
      if (prefix) send(prefix)
      prefix = ''
    }
  }
}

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
 * Bis zu so vielen Zeichen wartet Ausgabe nicht auf den Takt (terminal/62): Das
 * Echo eines Tastendrucks kommt in PowerShell als rund sieben kleine Stücke in
 * 5 ms, das Zeichen erst im dritten, und unter Windows feuert der Takt frühestens
 * nach rund 15 ms.
 */
export const SMALL_OUTPUT_CHARS = 4096
/**
 * So viele kleine Stücke gehen je Stoß sofort; danach bündelt der Takt wieder,
 * bis ein ganzer Takt ruhig war. So bleibt ein steter Strom kleiner Zeilen gebündelt.
 */
export const EAGER_SENDS = 16

const HIDE_CURSOR_PARAMS = '?25'

/** Index des Endzeichens der CSI-Folge, die bei `start` beginnt (`ESC [`); `data.length`, wenn sie noch nicht endet. */
function csiEnd(data: string, start: number): number {
  let index = start + 2
  while (index < data.length && data.charCodeAt(index) < 0x40) index++
  return index
}

/**
 * Ob die Ausgabe nur aus dem besteht, was PSReadLine vor das Zeichen eines Echos
 * stellt und was allein nichts zeigt: Verbergen der Schreibmarke (`ESC[?25l`) und
 * Farben (`ESC[…m`). Eine CSI-Folge, die noch nicht endet, zählt dazu.
 */
function onlyPreamble(data: string): boolean {
  for (let index = 0; index < data.length; index++) {
    if (data[index] !== '\x1b' || data[index + 1] !== '[') return false
    const end = csiEnd(data, index)
    const final = data[end]
    const hide = final === 'l' && data.slice(index + 2, end) === HIDE_CURSOR_PARAMS
    if (final !== undefined && final !== 'm' && !hide) return false
    index = end
  }
  return true
}

/**
 * Bündeln (Feinschliff 08): Das erste Stück nach einer Pause geht sofort, was
 * danach kommt, sammelt der Bündler `milliseconds` lang und schickt es als ein
 * Stück. Ausnahme (terminal/62): Ist alles Wartende klein (`SMALL_OUTPUT_CHARS`),
 * geht es sofort, höchstens `EAGER_SENDS`-mal, bis ein Takt ganz ruhig war.
 * Kleine Ausgabe am Anfang eines Takts, die nur die Schreibmarke verbirgt oder
 * Farben setzt, wartet auf das nächste Stück, höchstens bis zum Takt: Nur die
 * erste Sendung nach einer Taste verarbeitet xterm.js sofort, jede weitere nach
 * einem `setTimeout`; das Zeichen des Echos gehört in sie (PSReadLine schickt
 * erst `ESC[?25l` allein, dann die Farbe, dann das Zeichen). Alles andere, auch
 * Steuerfolgen ohne Text (Pfeiltasten, Rückschritt), geht sofort.
 * Eine Zeichenhälfte am Ende wartet auf das nächste Stück.
 */
export function outputBatcher(
  send: (data: string) => void,
  milliseconds: number,
  timers: BatchTimers = globalTimers
): OutputBatcher {
  let pending = ''
  let timer: unknown
  let waiting = false
  /** Sofortige Sendungen, die dieser Stoß noch hat. */
  let eager = EAGER_SENDS
  /** In diesem Takt ging etwas sofort: Er war nicht ruhig. */
  let eagerInTick = false
  /** In diesem Takt ging schon etwas; danach wartet nichts mehr auf das Zeichen. */
  let started = false

  /** Schickt das Gesammelte. Außer am Ende wartet eine Zeichenhälfte. `true`: Es ging etwas. */
  function flush(final: boolean): boolean {
    let data = pending
    pending = ''
    if (!final && endsInHalf(data)) {
      pending = data.slice(-1)
      data = data.slice(0, -1)
    }
    if (!data) return false
    started = true
    send(data)
    return true
  }

  const tick = (): void => {
    waiting = false
    const busy = eagerInTick
    eagerInTick = false
    // Jeder Takt beginnt neu: Die nächste Taste kann kommen, solange der Stoß noch läuft.
    started = false
    // Nur neu stellen, wenn etwas ging: Eine wartende Zeichenhälfte geht mit dem
    // nächsten Stück, das ohne Timer sofort gesendet wird (Nachlauf 02).
    if (flush(false) || busy) schedule()
    else eager = EAGER_SENDS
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
      const small = pending.length <= SMALL_OUTPUT_CHARS
      // Verbergen und Farben am Anfang eines Takts warten auf das Zeichen, längstens bis zum Takt.
      const ready = !small || started || !onlyPreamble(pending)
      if (!waiting) {
        if (ready) flush(false)
        schedule()
      } else if (eager > 0 && small && ready && flush(false)) {
        eager--
        eagerInTick = true
      }
    },
    end() {
      if (waiting) timers.clear(timer)
      waiting = false
      flush(true)
      started = false
    }
  }
}
