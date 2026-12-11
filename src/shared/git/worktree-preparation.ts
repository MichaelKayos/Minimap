/**
 * Wie Anlegen und Vorbereiten eines neuen Worktrees enden (worktree-management/04,
 * 06): Hier, damit `src/main/git/` sie liefert und `src/main/sessions/` sie
 * liest, ohne dass Sessions Git importieren.
 */

/**
 * Warum kein Worktree entstand: `unavailable` Git taugt hier nicht (mehr),
 * `exists` kein freier Name, `exit` Git lehnte ab (Exit-Code und Meldung im
 * Protokoll, Git's erste Zeile als `gitMessage` unter dem Schritt,
 * worktree-management/17), sonst der Grund des Ports (`missing`, `timeout`,
 * `failed`, `refused`).
 */
export type NewWorktreeReason = 'unavailable' | 'exists' | 'exit' | 'missing' | 'timeout' | 'failed' | 'refused'

/**
 * Wie Anlegen scheiterte (worktree-management/17): ein Grund, dazu Git's erste
 * Zeile, wenn es eine gab. `incomplete`: `worktree add` scheiterte oder lief zu
 * lange, aber Git führt den Ordner `worktree` jetzt doch als Worktree; ein
 * neuer Versuch legt dann keinen zweiten an, erst muss dieser weg.
 */
export type NewWorktreeFailure =
  | { reason: NewWorktreeReason; gitMessage?: string }
  | { reason: 'incomplete'; worktree: string; gitMessage?: string }

/**
 * Warum ein Befehl der Vorbereitung kein Ergebnis gab: `missing` die Shell
 * startete nicht, `timeout` Zeitlimit überschritten, `cancelled` abgebrochen,
 * `failed` lief nicht bis zum Ende. Ein Exit-Code ungleich 0 ist ein Ergebnis, kein Grund.
 */
export type SetupRunReason = 'missing' | 'timeout' | 'cancelled' | 'failed'

/**
 * Wie die Vorbereitung scheiterte: beim Kopieren (`ignored`: Git nannte die
 * ignorierten Dateien nicht; `files`: diese ließen sich nicht kopieren), an
 * einem Befehl (Exit-Code oder Grund) oder weil der Nutzer die Befehle für
 * diesen Ordner noch nicht zugelassen hat (`approval`: genau diese, Q34).
 */
type PrepareFailure =
  | { step: 'copy'; ignored: true }
  | { step: 'copy'; files: string[] }
  | { step: 'setup'; command: string; exitCode: number }
  | { step: 'setup'; command: string; reason: SetupRunReason }
  | { step: 'setup'; approval: string[] }

export type PrepareResult = { ok: true } | ({ ok: false } & PrepareFailure)
