/**
 * Der Titel eines Fensters aus zwei Teilen: dem eigentlichen (Ordner, Zahl
 * „braucht dich“) und, während die App beendet, dem Fortschritt dahinter.
 * Wechselt der eine, bleibt der andere (Nachlauf 02). Ohne Electron, damit es
 * sich prüfen lässt.
 */
export interface TitledWindow {
  getTitle(): string
  setTitle(title: string): void
  isDestroyed(): boolean
}

const bases = new WeakMap<TitledWindow, string>()
let suffix: string | undefined

function apply(window: TitledWindow): void {
  if (window.isDestroyed()) return
  let base = bases.get(window)
  if (base === undefined) {
    base = window.getTitle()
    bases.set(window, base)
  }
  window.setTitle(suffix ? `${base} – ${suffix}` : base)
}

/** Der eigentliche Titel; ein laufender Fortschritt bleibt dahinter stehen. */
export function setBaseTitle(window: TitledWindow, title: string): void {
  bases.set(window, title)
  apply(window)
}

/** Fortschritt hinter dem Titel aller `windows`; `undefined` entfernt ihn. */
export function setTitleProgress(windows: readonly TitledWindow[], text: string | undefined): void {
  suffix = text
  windows.forEach(apply)
}
