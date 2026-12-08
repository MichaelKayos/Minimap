/**
 * Port „Seite“: die Oberfläche eines Fensters, wie der Hauptprozess sie
 * braucht. Strukturell: `WebContents` erfüllt ihn ohne Hülle. Der Besitz von
 * Fragen, Terminals und Wächtern vergleicht heute Objekte; eine Hülle je Aufruf
 * würde ihn still brechen, darum geht das echte Objekt unverändert durch.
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
