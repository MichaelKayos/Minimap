/**
 * Alt allein öffnet das App-Menü (app-rahmen/28), wie die Menüleiste unter
 * Windows: Alt drücken und loslassen, ohne eine andere Taste oder die Maus
 * dazwischen. Nicht bei AltGr: Windows meldet es als Strg+Alt oder als
 * `AltGraph`, etwa AltGr+Q für `@`. Verlässt der Fokus das Fenster (Alt+Tab),
 * zählt der Druck nicht mehr.
 */

/** Was die Erkennung von einem Tastendruck braucht. */
export type AltKey = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'shiftKey' | 'metaKey' | 'repeat'>

interface AltAlone {
  /** Ein Tastendruck. Alt allein macht scharf, alles andere bricht ab. */
  keydown(event: AltKey): void
  /** Eine Taste losgelassen. `true`, wenn es Alt allein war: Das Menü geht auf. */
  keyup(event: AltKey): boolean
  /** Maus, Rad oder Blur: Der Druck zählt nicht mehr. */
  cancel(): void
}

const isPlainAlt = (event: AltKey): boolean =>
  event.key === 'Alt' && !event.ctrlKey && !event.shiftKey && !event.metaKey

export function altAlone(): AltAlone {
  let armed = false
  return {
    keydown(event) {
      // Hält man Alt, wiederholt es sich; das bricht nichts ab.
      if (event.repeat && event.key === 'Alt') return
      armed = isPlainAlt(event)
    },
    keyup(event) {
      const opens = armed && isPlainAlt(event)
      armed = false
      return opens
    },
    cancel() {
      armed = false
    }
  }
}
