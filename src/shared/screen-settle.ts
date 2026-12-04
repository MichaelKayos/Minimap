/** So lange ohne neue Ausgabe, dann steht das Bild. */
export const SETTLE_QUIET_MS = 150
/** Nach dem Ende einer synchronisierten Ausgabe reicht weniger Ruhe. */
export const SETTLE_AFTER_SYNC_MS = 50
/** Spätestens dann wird gezeigt, was da ist, auch wenn weiter Ausgabe kommt. */
export const SETTLE_AT_MOST_MS = 2_000
/**
 * Kommt nach dem ersten Stück so lange nur „Attaching…“ oder „Session is
 * starting“, wird trotzdem gezeigt, was da ist. Das Wecken einer ruhenden
 * Session dauerte gemessen bis zu 7,6 s.
 */
export const SETTLE_GIVE_UP_MS = 20_000

/** Ende einer synchronisierten Ausgabe (DEC-Modus 2026). */
const SYNC_END = '\u001b[?2026l'

/* eslint-disable no-control-regex -- Steuerfolgen des Terminals */
/** CSI-, OSC- und kurze Folgen, dazu eine am Ende abgeschnittene. */
const SEQUENCES = /\u001b\[[0-?]*[ -/]*[@-~]|\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)|\u001b[^[\]]|\u001b(?:\[[0-?]*[ -/]*|\][^\u0007\u001b]*)?$/g
/* eslint-enable no-control-regex */
/** Was `claude attach` zeigt, bevor die Session ihr Bild schickt. */
const PLACEHOLDERS = /Attaching|Session is starting/gi
const WAKING = /Session is starting/i

/** Der sichtbare Text, ohne Steuerfolgen. */
function visibleText(output: string): string {
  return output.replace(SEQUENCES, '')
}

/** Die Platzhalter ohne Leerraum, für einen am Ende abgeschnittenen. */
const PLACEHOLDER_WORDS = ['attaching', 'sessionisstarting']

/**
 * Nur Steuerfolgen, Leerraum und die Platzhalter von `claude attach`. Der
 * letzte darf noch unvollständig sein: Er kann über zwei Stücke verteilt ankommen.
 */
function isPlaceholder(text: string): boolean {
  const rest = text.replace(PLACEHOLDERS, '').replace(/[\s.…]/g, '').toLowerCase()
  return PLACEHOLDER_WORDS.some((word) => word.startsWith(rest))
}

export interface SettleDetector {
  receive(data: string): void
  dispose(): void
}

/**
 * Meldet einmal, wann das Bild eines Terminals steht: nach dem ersten Bild
 * 150 ms Ruhe, oder 50 ms Ruhe nach dem Ende einer synchronisierten Ausgabe,
 * spätestens 2 s nach dem ersten Bild.
 *
 * Kein Bild ist, was nichts zeigt außer „Attaching…“ oder „Session is
 * starting“: Anfragen ans Terminal, Moduswechsel, die Platzhalter von
 * `claude attach`. Kommt nichts anderes, gilt das Bild 20 s nach dem ersten
 * Stück trotzdem als stehend. `onWaking` meldet einmal „Session is starting“.
 */
export function settleDetector(onSettled: () => void, onWaking?: () => void): SettleDetector {
  let quiet: ReturnType<typeof setTimeout> | undefined
  let atMost: ReturnType<typeof setTimeout> | undefined
  let giveUp: ReturnType<typeof setTimeout> | undefined
  let done = false
  let woke = false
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
    if (!woke && WAKING.test(text)) {
      woke = true
      onWaking?.()
    }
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
