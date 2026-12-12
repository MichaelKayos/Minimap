/** Port „Logger“: Was misslang oder zum Stand gehört, steht im Protokoll des Hauptprozesses. */
export interface Logger {
  /** `operation` sagt, was misslang, etwa „Sessions neu lesen“. */
  error(operation: string, error: unknown): void
  /** Eine Zeile zum Stand, keine Fehler. Nur Werte der App, nie Inhalte von Nutzern. */
  info(operation: string, details: Record<string, unknown>): void
}
