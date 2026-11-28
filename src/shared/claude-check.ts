/** Ergebnis der Prüfung beim Start, wie es auch die Oberfläche bekommt. */
export type ClaudeCheckResult = { ok: true } | ({ ok: false } & ClaudeProblem)

export interface ClaudeProblem {
  /** Was fehlt, als Satz für die Hinweisseite. */
  missing: string
  /** Befehl zum Installieren oder Aktualisieren. */
  fix: { action: 'Installieren' | 'Aktualisieren'; command: string }
  /** Meldung des fehlgeschlagenen Schritts, falls es eine gibt. */
  details: string
}

/** Was das Preload-Skript der Oberfläche unter `window.minimap` anbietet. */
export interface MinimapApi {
  checkClaude(): Promise<ClaudeCheckResult>
}
