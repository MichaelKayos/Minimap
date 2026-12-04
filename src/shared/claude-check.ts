/** Ergebnis der Prüfung beim Start, wie es auch die Oberfläche bekommt. */
export type ClaudeCheckResult = { ok: true } | ({ ok: false } & ClaudeProblem)

export interface ClaudeProblem {
  /** Was fehlt, als Satz für die Hinweisseite. */
  missing: string
  /** Befehl zum Installieren oder Aktualisieren. Die Art wählt den Text (A8). */
  fix: { kind: 'install' | 'update'; command: string }
  /** Meldung des fehlgeschlagenen Schritts, falls es eine gibt. */
  details: string
}
