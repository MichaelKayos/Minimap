/**
 * Der Titel eines Fensters aus zwei Teilen: dem eigentlichen (Ordner, Zahl
 * „braucht dich“) und, während die App beendet, dem Fortschritt dahinter.
 * Wechselt der eine, bleibt der andere (Nachlauf 02). Ohne Electron, damit es
 * sich prüfen lässt. Beide Teile gelten nach der `id` der Seite des Fensters,
 * nicht nach dem Objekt (architecture/61).
 */
export interface TitledWindow {
  getTitle(): string
  setTitle(title: string): void
  isDestroyed(): boolean
}

/** Was die Titel der Fenster halten: je Seite der eigentliche Titel und der Fortschritt dahinter. */
export function createWindowTitles() {
  const bases = new Map<number, string>()
  const suffixes = new Map<number, string>()

  function apply(pageId: number, window: TitledWindow): void {
    if (window.isDestroyed()) return
    let base = bases.get(pageId)
    if (base === undefined) {
      base = window.getTitle()
      bases.set(pageId, base)
    }
    const suffix = suffixes.get(pageId)
    window.setTitle(suffix ? `${base} – ${suffix}` : base)
  }

  return {
    /** Der eigentliche Titel; ein laufender Fortschritt bleibt dahinter stehen. */
    setBaseTitle(pageId: number, window: TitledWindow, title: string): void {
      bases.set(pageId, title)
      apply(pageId, window)
    },
    /** Fortschritt hinter dem Titel; `undefined` entfernt ihn. */
    setTitleProgress(pageId: number, window: TitledWindow, text: string | undefined): void {
      if (text === undefined) suffixes.delete(pageId)
      else suffixes.set(pageId, text)
      apply(pageId, window)
    },
    /** Das Fenster ist zu: Seine Teile braucht niemand mehr. */
    forgetTitle(pageId: number): void {
      bases.delete(pageId)
      suffixes.delete(pageId)
    }
  }
}

export type WindowTitles = ReturnType<typeof createWindowTitles>
