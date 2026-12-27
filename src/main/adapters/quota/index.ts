/**
 * Das Kontingent je Anbieter. Den Aufruf bereitet der Startdienst vor (cli-aufrufe/52): dasselbe Programm und dieselbe
 * Umgebung wie für Chat, Terminal und Turns, mit den gespeicherten Abweichungen des Wegs.
 */
import { execFile } from 'node:child_process'
import { tmpdir } from 'node:os'
import { promisify } from 'node:util'
import { parsedJson } from '../../../shared/workflow/repo-config'
import type { AccountQuota } from '../../ports/account-quota'
import type { CliCalls } from '../../ports/agent-cli'
import { programLaunch } from '../agent-programs/batch-launch'
import { claudeQuota } from './claude'
import { codexQuota } from './codex'
import { antigravityWindows } from './parse'

/** `agy usage --json` aus dem Weg `antigravity.quota` des Katalogs (cli-aufrufe/05); ein `agy.cmd` startet über sein Ziel (Q30). */
async function antigravity({ prepare }: Pick<CliCalls, 'prepare'>, signal: AbortSignal) {
  const plan = await prepare('antigravity.quota', { values: {} })
  const launch = 'reason' in plan || plan.program === undefined ? undefined : programLaunch(plan.program, plan.args)
  if (!launch || 'reason' in plan) return []
  const child = promisify(execFile)(launch.file, launch.args, {
    env: plan.environment,
    cwd: tmpdir(),
    windowsHide: true,
    signal,
    maxBuffer: 524288
  })
  child.child.stdin?.end()
  const { stdout } = await child
  return antigravityWindows(parsedJson(stdout))
}

/** `claude`: die Quelle des ersten Kontos (`claudeAccountQuota`, mehrere-konten/09), sonst nur sein Kontingent. */
export function accountQuotas(
  calls: CliCalls,
  claude: AccountQuota = { id: 'claude', read: (signal) => claudeQuota(calls, signal) }
): AccountQuota[] {
  return [
    claude,
    { id: 'codex', read: (signal) => codexQuota(calls, signal) },
    {
      id: 'antigravity',
      installed: async () => !('reason' in (await calls.programs.locate('antigravity'))),
      read: (signal) => antigravity(calls, signal)
    }
  ]
}
