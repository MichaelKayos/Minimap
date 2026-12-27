import { limitLine } from '../../shared/autopilot/check-red'
import { gitFolder } from '../../shared/git/worktrees'
import { appendComment } from '../../shared/workflow/markdown'
import { relativePath } from '../../shared/workflow/paths'
import type { EnvironmentFiles, FileReason } from '../ports/environment-files'

/**
 * Schreibt `**An Grenze gestoppt:**` unter „Comments“ in die Kopie des Tickets
 * im Worktree (laufgrenzen/05), nie in den Hauptordner (Q12). `reason`, wenn die
 * Kopie fehlt oder sich nicht schreiben lässt.
 */
export async function noteLimit(
  files: Pick<EnvironmentFiles, 'update'>,
  worktree: string,
  ticket: string,
  minutes: number
): Promise<{ reason?: FileReason }> {
  const entry = relativePath(ticket)
  if (!entry) return { reason: 'outside' }
  const result = await files.update(gitFolder(worktree), entry, (text) => appendComment(text, limitLine(minutes)))
  return 'reason' in result ? { reason: result.reason } : {}
}
