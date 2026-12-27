/** Was alle `git`-Aufrufe in einer Sandbox teilen (ADR 0048, Abschnitt „Git“). */
import type { GitRun } from '../../ports/git-cli'
import type { SandboxGitRefusal } from '../../ports/sandbox-git'

/**
 * Gilt nur für diese Aufrufe, geschrieben wird davon nichts: keine Hooks, keine Signatur, keine Identität, keine
 * Ignorier- und Attributdateien des Nutzers, und kein Hintergrundprozess, der den Ordner beim Umbenennen hielte.
 */
export const NEUTRAL: readonly string[] = Object.entries({
  'user.name': 'Minimap',
  'user.email': 'minimap@localhost',
  'commit.gpgSign': 'false',
  'core.hooksPath': '/dev/null',
  'core.excludesFile': '/dev/null',
  'core.attributesFile': '/dev/null',
  'core.autocrlf': 'false',
  'core.fsmonitor': 'false',
  'gc.auto': '0',
  'maintenance.auto': 'false'
}).flatMap(([key, value]) => ['-c', `${key}=${value}`])

/** Die Antwort eines gescheiterten Aufrufs; `undefined`, wenn er durchlief. */
export function refusalOf(step: string, run: GitRun): SandboxGitRefusal | undefined {
  if ('reason' in run)
    return run.reason === 'missing' ? { reason: 'missing' } : { reason: 'failed', detail: `git ${step}: ${run.reason}` }
  if (run.exitCode === 0) return undefined
  const detail = `git ${step}: ${run.stderr.trim() || run.exitCode}`
  return { reason: /no space left on device/i.test(run.stderr) ? 'no-space' : 'failed', detail }
}
