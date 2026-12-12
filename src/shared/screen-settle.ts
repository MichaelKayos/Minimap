/** So lange ohne neue Ausgabe, dann steht das Bild. */
const SETTLE_QUIET_MS = 150
/** Nach dem Ende einer synchronisierten Ausgabe reicht weniger Ruhe. */
const SETTLE_AFTER_SYNC_MS = 50
/** Spätestens dann wird gezeigt, was da ist, auch wenn weiter Ausgabe kommt. */
const SETTLE_AT_MOST_MS = 2_000
/**
 * Kommt nach dem ersten Stück so lange nur „Attaching…“ oder „Session is
 * starting“, wird trotzdem gezeigt, was da ist. Das Wecken einer ruhenden
 * Session dauerte gemessen bis zu 7,6 s.
 */
export const SETTLE_GIVE_UP_MS = 20_000

/** Ende einer synchronisierten Ausgabe (DEC-Modus 2026). */
const SYNC_END = '\u001b[?2026l'

/* oxlint-disable no-control-regex -- Steuerfolgen des Terminals */
/** CSI-, OSC- und kurze Folgen, dazu eine am Ende abgeschnittene. */
const SEQUENCES =
  /\u001b\[[0-?]*[ -/]*[@-~]|\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)|\u001b[^[\]]|\u001b(?:\[[0-?]*[ -/]*|\][^\u0007\u001b]*)?$/g
/* oxlint-enable no-control-regex */
/**
 * Was `claude` zeigt, bevor die Session ihr Bild schickt: `attach` und, beim
 * Kaltstart, der Hintergrund-Dienst (aufgezeichnet in
 * `fixtures/screen-settle/cold-start-2.1.336.json`). Weckt `attach` eine
 * gestoppte Session, sind es drei Zeilen untereinander, ohne Farben (2.1.341,
 * `fixtures/screen-settle/wake-2.1.341.json`): „Waking session <ID>…“,
 * „Attaching…“, „Waiting for session to redraw… · ctrl+z to detach“.
 */
const PLACEHOLDERS =
  /Attaching|Session is starting|Starting background service|Waking session(?: [0-9a-f]+)?|Waiting for session to redraw|· ctrl\+z to detach/gi
const WAKING = /Session is starting|Waking session/i
const SERVICE = /Starting background service/i

/** Der sichtbare Text, ohne Steuerfolgen. */
function visibleText(output: string): string {
  return output.replace(SEQUENCES, '')
}

/** Die Platzhalter ohne Leerraum, für einen am Ende abgeschnittenen. */
const PLACEHOLDER_WORDS = [
  'attaching',
  'sessionisstarting',
  'startingbackgroundservice',
  'wakingsession',
  'waitingforsessiontoredraw',
  '·ctrl+ztodetach'
]

/** Länger ist eine Zeile kein Zwischentext mehr. */
const SHORT_LINE = 60

/**
 * Nur Steuerfolgen, Leerraum und die Platzhalter von `claude`. Der letzte darf
 * noch unvollständig sein: Er kann über zwei Stücke verteilt ankommen.
 * Allgemein: Eine einzelne kurze Zeile, die mit „…“ oder „...“ endet, ist auch
 * ein Zwischentext, kein Bild; so ein neuer von `claude`.
 */
function isPlaceholder(text: string): boolean {
  const known = text.replace(PLACEHOLDERS, '')
  const rest = known.replace(/[\s.…]/g, '').toLowerCase()
  if (PLACEHOLDER_WORDS.some((word) => word.startsWith(rest))) return true
  const lines = known
    .split(/\r?\n|\r/)
    .map((line) => line.trim())
    .filter(Boolean)
  return lines.length === 1 && lines[0]!.length <= SHORT_LINE && /(?:…|\.\.\.)$/.test(lines[0]!)
}

/** Eine Zeile, die nur ein bekannter Platzhalter von `claude` ist („Attaching…“). */
export function isPlaceholderLine(line: string): boolean {
  return line.trim() !== '' && line.replace(PLACEHOLDERS, '').replace(/[\s.…]/g, '') === ''
}

/** Was ein Zwischentext über den Aufbau sagt. */
type PlaceholderNote = 'waking' | 'service'

interface SettleDetector {
  receive(data: string): void
  dispose(): void
}

/**
 * Meldet einmal, wann das Bild eines Terminals steht: nach dem ersten Bild
 * 150 ms Ruhe, oder 50 ms Ruhe nach dem Ende einer synchronisierten Ausgabe,
 * spätestens 2 s nach dem ersten Bild.
 *
 * Kein Bild ist, was nichts zeigt außer einem Zwischentext wie „Attaching…“,
 * „Session is starting“ oder „Starting background service…“: Anfragen ans
 * Terminal, Moduswechsel, die Platzhalter von `claude`. Kommt nichts anderes, gilt das Bild 20 s nach dem ersten
 * Stück trotzdem als stehend. `onNote` meldet je einmal „Session is starting“
 * (`waking`) und „Starting background service“ (`service`).
 */
export function settleDetector(onSettled: () => void, onNote?: (note: PlaceholderNote) => void): SettleDetector {
  let quiet: ReturnType<typeof setTimeout> | undefined
  let atMost: ReturnType<typeof setTimeout> | undefined
  let giveUp: ReturnType<typeof setTimeout> | undefined
  let done = false
  const noted = new Set<PlaceholderNote>()

  function note(text: string): void {
    for (const [kind, pattern] of [
      ['service', SERVICE],
      ['waking', WAKING]
    ] as const) {
      if (noted.has(kind) || !pattern.test(text)) continue
      noted.add(kind)
      onNote?.(kind)
    }
  }
  /** Alle Ausgabe bis zum ersten Bild, danach `undefined`. */
  let before: string | undefined = ''
  // Die Folge kann über zwei Stücke verteilt ankommen.
  let tail = ''

  function stop(): void {
    done = true
    clearTimeout(quiet)
    clearTimeout(atMost)
    clearTimeout(giveUp)
  }

  function settle(): void {
    if (done) return
    stop()
    onSettled()
  }

  /** Ist mit diesem Stück das erste Bild da? */
  function picture(data: string): boolean {
    if (before === undefined) return true
    before += data
    const text = visibleText(before)
    note(text)
    if (isPlaceholder(text)) return false
    before = undefined
    return true
  }

  return {
    receive(data) {
      if (done) return
      giveUp ??= setTimeout(settle, SETTLE_GIVE_UP_MS)
      const seen = tail + data
      tail = seen.slice(-(SYNC_END.length - 1))
      if (!picture(data)) return
      atMost ??= setTimeout(settle, SETTLE_AT_MOST_MS)
      clearTimeout(quiet)
      quiet = setTimeout(settle, seen.includes(SYNC_END) ? SETTLE_AFTER_SYNC_MS : SETTLE_QUIET_MS)
    },
    dispose: stop
  }
}
