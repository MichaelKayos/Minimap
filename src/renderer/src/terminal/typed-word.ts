/** Die Tippsuche in Bäumen, ohne Oberfläche: das Wort, das gerade getippt wird. */

/** So lange nach dem letzten Buchstaben gehört der nächste noch zum selben Wort. */
export const TYPE_AHEAD_MS = 700

/** Das Wort, das der Mensch gerade tippt: Es wächst mit jedem Buchstaben und beginnt nach einer Pause neu. */
export class TypedWord {
  private typed = ''
  private typedAt = -Infinity

  private readonly now: () => number
  constructor(now: () => number = () => performance.now()) {
    this.now = now
  }

  /** Tippt der Mensch gerade ein Wort? Dann gehört auch ein Leerzeichen zum Namen. */
  typing(): boolean {
    return this.typed !== '' && this.now() - this.typedAt <= TYPE_AHEAD_MS
  }

  /** Hängt den Buchstaben an und gibt das ganze Wort zurück, kleingeschrieben. */
  add(key: string): string {
    const now = this.now()
    this.typed = (now - this.typedAt > TYPE_AHEAD_MS ? '' : this.typed) + key.toLocaleLowerCase()
    this.typedAt = now
    return this.typed
  }
}
