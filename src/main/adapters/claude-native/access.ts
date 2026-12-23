import { createHash } from 'node:crypto'
import * as v from 'valibot'
import type { NativeConnection } from '../../../shared/sessions/native-provider'
import { accountId, type NativeReason } from '../../../shared/sessions/native-values'
import { parsedJson } from '../../../shared/workflow/repo-config'
import { CLAUDE_AUTH_STATUS } from '../../../shared/cli-calls/claude-runs'
import { isCliCallRefusal, stopReasonOf, type CallValues } from '../../../shared/cli-calls/types'
import type { AgentCliOptions, CliCalls } from '../../ports/agent-cli'
import type { ClaudeProcess } from '../../ports/claude-cli'
import type { NativePrintResult } from './request'

/** Proben und Anmeldung über den Startdienst (`claude.probe`, cli-aufrufe/03). */
export type Probes = Pick<CliCalls, 'start'> & Partial<Pick<CliCalls, 'overrides'>>
/** Wie die Plattform `claude -p` startet; der Startdienst kommt darüber (`claudeAgentCli`). */
export type Print = NonNullable<ClaudeProcess['printClaude']>

/** Eine Probe; ein Aufruf, der sich nicht zusammensetzen lässt, startet nicht und behält seinen Grund (cli-aufrufe/08). */
export async function probePrint(
  probes: Probes,
  values: CallValues,
  options: AgentCliOptions,
  stdout: (text: string) => void
): Promise<NativePrintResult> {
  const result = await probes.start('claude.probe', { values }, options, stdout)
  return isCliCallRefusal(result) ? { reason: stopReasonOf(result.reason) } : result
}

// Der Startdienst startet `claude -p` nur direkt aufgelöst in einer gefilterten Umgebung.
// --bare würde die Anmeldung des Nutzers abschalten und einen API-Schlüssel verlangen.
// Mit `--setting-sources ''` lädt Claude Code 2.1.353 keine CLAUDE.md, Skills, Plugins oder Hooks des Nutzers (Messung
// in `.scratch/agenten-zugriff/research/codex-messung/ergebnis.md`). Proben und Anmeldung laufen mit `--safe-mode`,
// wenn `cli-calls.json` ihn setzt (Q29); ihr Aufruf steht im Aufrufkatalog (`shared/cli-calls/claude-runs.ts`).
const status = v.object({ loggedIn: v.boolean() })
const subscription = v.object({
  authMethod: v.literal('claude.ai'),
  apiProvider: v.literal('firstParty'),
  subscriptionType: v.picklist(['pro', 'max', 'team', 'enterprise']),
  email: v.pipe(v.string(), v.trim(), v.email()),
  orgId: v.pipe(v.string(), v.trim(), v.nonEmpty())
})
function unavailable(reason: NativeReason): NativeConnection {
  if (reason === 'not-installed') return { state: 'missing', subscription: false, reason }
  if (reason === 'incompatible' || reason === 'unsupported')
    return { state: 'incompatible', subscription: false, reason }
  if (reason === 'signed-out') return { state: 'sign-in-required', subscription: false, reason }
  return { state: 'unavailable', subscription: false, reason }
}
function account(data: unknown, exitCode: number): NativeConnection {
  const read = v.safeParse(status, data)
  if (!read.success) return unavailable('invalid-result')
  if (!read.output.loggedIn) return unavailable('signed-out')
  if (exitCode !== 0) return unavailable('unavailable')
  const sub = v.safeParse(subscription, data)
  if (!sub.success) return unavailable('not-entitled')
  const { email, orgId } = sub.output
  // Kontowechsel erkennen, ohne die Adresse im Verlauf zu speichern.
  const key = createHash('sha256')
    .update(JSON.stringify([orgId, email.toLowerCase()]))
    .digest('hex')
  return { state: 'ready', subscription: true, accountId: v.parse(accountId, key) }
}

export async function checkAccess(
  print: Probes | undefined,
  available: () => Promise<boolean>,
  signal: AbortSignal,
  cwd?: string
): Promise<NativeConnection> {
  if (!print) return unavailable('not-installed')
  try {
    if (!(await available())) return unavailable('permission-required')
    let output = ''
    const result = await probePrint(
      print,
      CLAUDE_AUTH_STATUS,
      { cwd, deadline: Date.now() + 10000, signal },
      (part) => {
        if (output.length <= 16384) output += part.slice(0, 16385)
      }
    )
    if ('reason' in result) return unavailable(result.reason)
    if (result.exitCode !== 0 && !output.trim()) return unavailable('incompatible')
    if (output.length > 16384) return unavailable('invalid-result')
    return account(parsedJson(output), result.exitCode)
  } catch {
    return unavailable('unavailable')
  }
}
