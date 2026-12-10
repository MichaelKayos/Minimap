/**
 * Wie Anlegen und Vorbereiten eines neuen Worktrees enden (worktree-management/04,
 * 06): Hier, damit `src/main/git/` sie liefert und `src/main/sessions/` sie
 * liest, ohne dass Sessions Git importieren.
 */

/**
 * Warum kein Worktree entstand: `unavailable` Git taugt hier nicht (mehr),
 * `exists` kein freier Name, `exit` Git lehnte ab (Exit-Code und Meldung in
 * `detail`), sonst der Grund des Ports (`missing`, `timeout`, `failed`, `refused`).
 */
export type NewWorktreeReason = 'unavailable' | 'exists' | 'exit' | 'missing' | 'timeout' | 'failed' | 'refused'

/**
 * Warum ein Befehl der Vorbereitung kein Ergebnis gab: `missing` die Shell
 * startete nicht, `timeout` Zeitlimit überschritten, `cancelled` abgebrochen,
 * `failed` lief nicht bis zum Ende. Ein Exit-Code ungleich 0 ist ein Ergebnis, kein Grund.
 */
export type SetupRunReason = 'missing' | 'timeout' | 'cancelled' | 'failed'

/**
 * Wie die Vorbereitung scheiterte: beim Kopieren (`ignored`: Git nannte die
 * ignorierten Dateien nicht; `files`: diese ließen sich nicht kopieren) oder an
 * einem Befehl (Exit-Code oder Grund).
 */
type PrepareFailure =
  | { step: 'copy'; ignored: true }
  | { step: 'copy'; files: string[] }
  | { step: 'setup'; command: string; exitCode: number }
  | { step: 'setup'; command: string; reason: SetupRunReason }

export type PrepareResult = { ok: true } | ({ ok: false } & PrepareFailure)
