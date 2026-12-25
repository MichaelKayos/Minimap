/**
 * Das Repository einer Sandbox (ADR 0048): eigener kleiner Port neben `GitCli`, denn nur Minimap selbst ruft ihn, zum
 * Anlegen nur in einem Ordner, den es gerade angelegt hat. Befehle und Gründe stehen in ADR 0048.
 */
import type { AbsolutePath } from '../../shared/brands'

/** `missing`: Git fehlt oder ist zu alt. `detail` ist nur fürs Protokoll. */
export type SandboxGitRefusal = { reason: 'missing' | 'no-space' | 'failed'; detail?: string }

/**
 * Was seit dem ersten Commit dazukam. `worktrees`: die Pfade der Worktrees ohne den Hauptordner, dazu, was in
 * `<sandbox>.worktrees` liegt, ohne dass Git es kennt.
 */
export interface SandboxGitState {
  commits: number
  stashes: number
  files: number
  worktrees: readonly string[]
}

export interface SandboxGit {
  /** Ob Git da und neu genug ist; startet sonst nichts. */
  ready(): Promise<boolean>
  /**
   * Macht aus dem Ordner ein Repository auf `main` mit genau einem Commit aus allem, was darin liegt. `excluded`:
   * Einträge, die Git in diesem Repository nie zeigt (`.git/info/exclude`). Unabhängig von Identität, Hooks,
   * Vorlagen und Signatur des Nutzers; an dessen Konfiguration ändert es nichts.
   */
  firstCommit(
    folder: AbsolutePath,
    commit: { message: string; excluded: readonly string[] }
  ): Promise<{ hash: string } | SandboxGitRefusal>
  /**
   * Der Stand gegenüber `firstCommit`, nur gelesen und ohne Sperren. Alles, was sich nicht sicher lesen lässt, ist ein
   * Grund. `excluded`: Einträge, die keine Änderung sind; sonst nimmt nur die `.gitignore` der Sandbox etwas aus.
   */
  state(
    folder: AbsolutePath,
    options: { firstCommit: string; excluded: readonly string[] }
  ): Promise<SandboxGitState | SandboxGitRefusal>
  /**
   * Verbindet ein verschobenes Repository wieder mit seinen Worktrees, in beide Richtungen (`git worktree repair`).
   * `worktrees`: ihre Ordner, wo sie jetzt liegen. `undefined`: Alle sind verbunden.
   */
  repair(folder: AbsolutePath, worktrees: readonly AbsolutePath[]): Promise<SandboxGitRefusal | undefined>
}
