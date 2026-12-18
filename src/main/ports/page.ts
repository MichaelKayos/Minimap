/**
 * Port „Seite“: die Oberfläche eines Fensters, wie der Hauptprozess sie
 * braucht. Strukturell: `WebContents` erfüllt ihn ohne Hülle. Terminals,
 * Sessions, Fragen, der Bereich aus `scopeOf` und die Grenzen je Fenster
 * gehören einer Seite nach ihrer `id` (architecture/40, architecture/62); eine Hülle je Aufruf
 * ändert daran nichts.
 *
 * `id` steht für das Fenster (unter Tauri sein Label), der Bereich aus
 * `scopeOf` für den aktuellen Seitenaufruf.
 */
export interface Page {
  readonly id: number
  /** Roh; typisiert sendet nur `publish(page, entry, value)`. */
  send(channel: string, ...args: unknown[]): void
  isDestroyed(): boolean
  isCrashed(): boolean
  isLoading(): boolean
}
