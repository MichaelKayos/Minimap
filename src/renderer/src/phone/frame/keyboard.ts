/**
 * Wie hoch die Bildschirmtastatur ist (remote-control/74): gemessen, sobald sie einmal offen war, vorher geschätzt. So
 * kann der Rahmen Platz machen, bevor sie aufgeht.
 */

/** So viel niedriger als sonst heißt: Die Tastatur ist offen. Die Leisten des Browsers machen weniger aus. */
const KEYBOARD = 120
/** Darunter liegt das Handy quer; dort nimmt die Tastatur mehr vom Bildschirm. */
const LANDSCAPE = 500
/** Lieber etwas zu hoch: Eine zu niedrige Schätzung verdeckt das Feld, und Safari verschiebt die Seite doch. */
const SHARE = { upright: 0.46, across: 0.65 }

interface Size {
  width: number
  height: number
}

export function keyboardSizes() {
  /** Die größte Höhe je Breite: Quer ist eine andere als hoch. */
  const tallest = new Map<number, number>()
  /** Die Tastatur je Breite; 0, wo beim Tippen keine aufging, etwa mit einer angeschlossenen. */
  const known = new Map<number, number>()
  const fullOf = ({ width, height }: Size): number => Math.max(tallest.get(Math.round(width)) ?? 0, height)

  return {
    /** Merkt sich, was gerade zu sehen ist. `true`, wenn die Tastatur offen ist; ohne Tippen wurde nur das Fenster kleiner. */
    note(size: Size, typing: boolean): boolean {
      const width = Math.round(size.width)
      const full = fullOf(size)
      tallest.set(width, full)
      const open = typing && full - size.height > KEYBOARD
      if (open) known.set(width, full - size.height)
      return open
    },
    /** Die Höhe, die neben der Tastatur bleiben wird; fehlt, wo keine zu erwarten ist. */
    expected(size: Size): number | undefined {
      const full = fullOf(size)
      const share = full < LANDSCAPE ? SHARE.across : SHARE.upright
      const keyboard = known.get(Math.round(size.width)) ?? Math.round(full * share)
      return keyboard ? full - keyboard : undefined
    },
    /** Es ging keine auf. */
    absent({ width }: Size): void {
      known.set(Math.round(width), 0)
    }
  }
}
