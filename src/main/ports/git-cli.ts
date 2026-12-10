/**
 * Naht „Git“ (ADR 0016, 0017): die Befehle, die Minimap von `git` will, mit
 * Namen statt freiem Aufruf. Die Ausgabe kommt ungelesen; was sie bedeutet,
 * entscheidet `src/shared/git/`. Umgesetzt in `adapters/git-cli/` auf der Plattform.
 */
import type { ShellResult } from './claude-cli'

/**
 * Warum `git` kein Ergebnis gab: `missing` kein nutzbares `git` gefunden,
 * `timeout` Zeitlimit überschritten, `failed` lief nicht bis zum Ende.
 */
type GitRunReason = 'missing' | 'timeout' | 'failed'

/** Ein Exit-Code ungleich 0 ist ein Ergebnis, kein Grund. */
export type GitRun = ShellResult | { reason: GitRunReason }

export interface GitCli {
  /** `git --version`. */
  version(): Promise<GitRun>
  /** `git --no-optional-locks status --porcelain=v2 --branch -z` im Ordner. */
  status(folder: string): Promise<GitRun>
}
