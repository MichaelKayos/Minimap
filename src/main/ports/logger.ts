/**
 * Port „Logger“: Was misslang oder zum Stand gehört, steht im Protokoll des Hauptprozesses.
 * Jede Zeile ist JSON mit Stufe, in der Datei und auf stdout (architecture/120, Q33). Läuft eine
 * Anfrage der Oberfläche, trägt die Zeile ihre Kennung (`requestId`).
 */
export interface Logger {
  /** `operation` sagt, was misslang, etwa „Sessions neu lesen“. */
  error(operation: string, error: unknown): void
  /** Etwas stimmt nicht, die App läuft aber weiter, etwa eine unbekannte Variable `MINIMAP_*`. */
  warn(operation: string, details: Record<string, unknown>): void
  /** Eine Zeile zum Stand, keine Fehler. Nur Werte der App, nie Inhalte von Nutzern. */
  info(operation: string, details: Record<string, unknown>): void
  /** Nur mit `MINIMAP_LOG_LEVEL=debug`; auch hier nie Inhalte von Nutzern. */
  debug(operation: string, details: Record<string, unknown>): void
}
