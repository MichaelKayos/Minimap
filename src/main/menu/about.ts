/** Für „Über Minimap“: was `claude --version` über sich sagt. */
import type { ShellResult } from '../ports/claude-cli'
import type { Refused } from '../../shared/file-problem'
import type { CliCallReason } from '../../shared/cli-calls/types'

/** „2.1.4 (Claude Code)“ → „2.1.4“. Ohne Erfolg, ohne Versionsnummer oder ohne Start (ein Grund) `null`. */
export function claudeVersionOf(result: ShellResult | Refused<CliCallReason>): string | null {
  if ('reason' in result || result.exitCode !== 0) return null
  return /\d+\.\d+\.\d+[\w.+-]*/.exec(result.stdout)?.[0] ?? null
}
