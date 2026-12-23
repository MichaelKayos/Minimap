/**
 * Das Kontingent je Anbieter. Das Programm kommt aus der einen Programmsuche (`LocateProgram`, cli-aufrufe/07):
 * dasselbe `codex` und `agy` wie für Chat, Terminal und Turns, mit gewähltem Pfad.
 */
import { execFile } from 'node:child_process'
import { tmpdir } from 'node:os'
import { promisify } from 'node:util'
import { composeCall } from '../../../shared/cli-calls/compose'
import { callTemplate } from '../../../shared/cli-calls/template'
import { launchEnvironment } from '../../../shared/cli-calls/environment'
import { parsedJson } from '../../../shared/workflow/repo-config'
import type { AccountQuota } from '../../ports/account-quota'
import type { CliCalls, LocateProgram } from '../../ports/agent-cli'
import type { StoredOverrides } from '../../../shared/cli-calls/types'
import type { PlatformId } from '../../ports/host-platform'
import { programLaunch } from '../agent-programs/batch-launch'
import { createGeminiCli } from '../gemini-provider/cli'
import { claudeQuota } from './claude'
import { codexQuota } from './codex'
import { antigravityWindows } from './parse'

/** Der Pfad des Programms; ohne Fund oder bei unpassendem gewähltem Pfad keiner. */
async function fileOf(locate: LocateProgram, provider: 'codex' | 'antigravity') {
  const found = await locate(provider)
  return 'reason' in found ? undefined : found.file
}

/**
 * `agy usage --json` aus dem Weg `antigravity.quota` des Katalogs (cli-aufrufe/05); erbt die Umgebung. Mit
 * Zusatzargumenten wie die übrigen Wege von `agy` gegen `agy --help` geprüft (`flag-unknown`, Q9).
 */
async function antigravity(
  locate: LocateProgram,
  signal: AbortSignal,
  stored: StoredOverrides,
  help: () => Promise<string | undefined>
) {
  const file = await fileOf(locate, 'antigravity')
  const overrides = stored('antigravity.quota')
  const known = overrides.extra?.length ? await help() : undefined
  // Vorlagenvariablen der Zusätze mit Datum und Sprache der App (cli-aufrufe/35, Q26).
  const plan = composeCall('antigravity.quota', overrides, {
    values: {},
    template: callTemplate(undefined),
    ...(known !== undefined && { help: known })
  })
  // Ein `agy.cmd` startet über sein Ziel (Q30).
  const launch = !file || 'reason' in plan ? undefined : programLaunch(file, plan.args)
  if (!launch || 'reason' in plan) return []
  const child = promisify(execFile)(launch.file, launch.args, {
    // Zusatzvariablen des Wegs über der geerbten Umgebung; ohne sie bleibt es beim Erben wie bisher.
    ...(Object.keys(plan.env).length && { env: launchEnvironment(plan, process.env) }),
    cwd: tmpdir(),
    windowsHide: true,
    signal,
    maxBuffer: 524288
  })
  child.child.stdin?.end()
  const { stdout } = await child
  return antigravityWindows(parsedJson(stdout))
}

export function accountQuotas(
  locate: LocateProgram,
  /** Das System des Starts, wie es der Katalog für `codex.quota` braucht. */
  system: PlatformId,
  /** Der Startdienst für `claude.quota`; ohne ihn liest Claude kein Kontingent. */
  calls?: CliCalls,
  /** Die gespeicherten Abweichungen je Weg (cli-aufrufe/08); Claude bekommt sie über den Startdienst. */
  stored: StoredOverrides = () => ({})
): AccountQuota[] {
  // `agy --help` je Programm und Version einmal, wie bei Turns und Terminal.
  const agy = createGeminiCli({ findBinary: () => fileOf(locate, 'antigravity'), stored })
  return [
    { id: 'claude', read: async (signal) => (calls ? claudeQuota(calls, signal) : []) },
    {
      id: 'codex',
      async read(signal) {
        const file = await fileOf(locate, 'codex')
        return file ? codexQuota(file, signal, system, stored('codex.quota')) : []
      }
    },
    {
      id: 'antigravity',
      installed: async () => !!(await fileOf(locate, 'antigravity')),
      read: (signal) => antigravity(locate, signal, stored, () => agy.help())
    }
  ]
}
