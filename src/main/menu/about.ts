/** Für „Über Minimap“: was `claude --version` über sich sagt. */
import type { ShellResult } from '../ports/claude-cli'

/** „2.1.4 (Claude Code)“ → „2.1.4“. Ohne Erfolg oder ohne Versionsnummer `null`. */
export function claudeVersionOf({ stdout, exitCode }: ShellResult): string | null {
  if (exitCode !== 0) return null
  return /\d+\.\d+\.\d+[\w.+-]*/.exec(stdout)?.[0] ?? null
}
