import { createHash } from 'node:crypto'
import * as v from 'valibot'
import type { NativeConnection } from '../../../shared/sessions/native-provider'
import { accountId, type NativeReason } from '../../../shared/sessions/native-values'
import { parsedJson } from '../../../shared/workflow/repo-config'
import type { ClaudeProcess } from '../../ports/claude-cli'

export type Print = NonNullable<ClaudeProcess['printClaude']>

// printClaude startet nur direkt aufgelöste Programme in einer gefilterten Umgebung.
// --bare würde die Anmeldung des Nutzers abschalten und einen API-Schlüssel verlangen.
export const isolated = ['--safe-mode', '--setting-sources', '']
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
  print: Print | undefined,
  available: () => Promise<boolean>,
  signal: AbortSignal,
  cwd?: string
): Promise<NativeConnection> {
  if (!print) return unavailable('not-installed')
  try {
    if (!(await available())) return unavailable('permission-required')
    let output = ''
    const result = await print(
      [...isolated, 'auth', 'status', '--json'],
      { cwd, stdin: '', deadline: Date.now() + 10000, signal },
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
