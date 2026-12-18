/**
 * Naht „Befehle der Vorbereitung“ (worktree-management/06): ein Befehl aus
 * `.minimap/worktree.json` oder die Installation zur Lockdatei, in der Shell
 * des Systems (`cmd.exe` unter Windows, `/bin/sh` sonst) im neuen Worktree.
 * Die Ausgabe kommt, während er läuft. Umgesetzt in `adapters/setup-shell/`.
 */

import type { SetupRunReason } from '../../shared/git/worktree-preparation'

/** Ein Exit-Code oder warum es keinen gab (`SetupRunReason`). */
export type SetupRun = { exitCode: number } | { reason: SetupRunReason }

export interface SetupCommand {
  /** Der Ordner, in dem der Befehl läuft: der neue Worktree. */
  cwd: string
  /** Variablen zusätzlich zur Umgebung des Benutzers, etwa `MINIMAP_WORKTREE`. */
  env: Readonly<Record<string, string>>
  /** Danach wird der Befehl samt allem, was er startete, beendet: `timeout`. */
  timeoutMs: number
  /** Bricht ab, samt allem, was er startete: `cancelled`. */
  signal?: AbortSignal | undefined
  /** Der aufrufende Workflow darf den Arbeitsordner erst nach Prozessende freigeben. */
  waitForClose?: boolean
  /** Prüft die aktuelle Freigabe nach der Auflösung des Anmeldepfads vor jedem Start. */
  canLaunch?: (() => Promise<boolean>) | undefined
  /** stdout und stderr in der Reihenfolge, in der sie kommen. */
  output(chunk: string): void
}

export interface SetupShell {
  /** Ohne Eingabe: Ein Befehl, der von stdin liest, bekommt sofort ihr Ende. */
  run(command: string, options: SetupCommand): Promise<SetupRun>
}
