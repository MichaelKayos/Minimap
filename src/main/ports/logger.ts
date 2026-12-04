/** Port „Logger“: Was misslang, steht im Protokoll des Hauptprozesses. */
export interface Logger {
  /** `operation` sagt, was misslang, etwa „Sessions neu lesen“. */
  error(operation: string, error: unknown): void
}
