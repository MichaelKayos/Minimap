/**
 * An- und Abmelden über `claude auth login` und `claude auth logout` (mehrere-konten/07, Q17, D11): Ob es sie gibt, sagt
 * die Hilfe der CLI; gestartet werden sie über den Weg `claude.sign-in` mit dem Ordner des Kontos. Das erste Konto erbt
 * die Umgebung ohne `CLAUDE_CONFIG_DIR` (D12).
 */
import { claudeLoginOptions, offersLogin } from '../../../shared/claude/auth-help'
import { CLAUDE_AUTH_HELP, CLAUDE_LOGIN_HELP, claudeLoginCall } from '../../../shared/cli-calls/claude-runs'
import type { LoginOptions } from '../../../shared/accounts/login'
import type { CallValues } from '../../../shared/cli-calls/types'
import type { AccountLoginCommands } from '../../ports/account-login'
import type { CliCalls } from '../../ports/agent-cli'

/** So lange gilt, was die Hilfe nannte; fehlte ein Befehl, fragt jede Anfrage neu. */
const KEPT_MS = 5 * 60_000

/** `callsOf`: der Startdienst eines Kontos; `calls` fragt die Hilfe, sie ist für jedes Konto dieselbe. */
export function claudeLoginCommands(
  calls: Pick<CliCalls, 'run'>,
  callsOf: (id: string) => Pick<CliCalls, 'prepare' | 'terminal'>,
  now: () => number = Date.now
): AccountLoginCommands {
  let kept: { options: LoginOptions; at: number } | undefined
  let reading: Promise<LoginOptions | undefined> | undefined

  async function help(values: CallValues): Promise<string | undefined> {
    const result = await calls.run('claude.sessions', { values }).catch(() => undefined)
    return result && !('reason' in result) && result.exitCode === 0 ? result.stdout : undefined
  }
  async function read(): Promise<LoginOptions | undefined> {
    const auth = await help(CLAUDE_AUTH_HELP)
    if (!auth?.trim()) return undefined
    const options = claudeLoginOptions(auth, (offersLogin(auth) && (await help(CLAUDE_LOGIN_HELP))) || '')
    kept = options.methods.length && options.signOut ? { options, at: now() } : undefined
    return options
  }

  return {
    options() {
      if (kept && now() - kept.at < KEPT_MS) return Promise.resolve(kept.options)
      return (reading ??= read().finally(() => (reading = undefined)))
    },
    async command(id, action, method) {
      const own = callsOf(id)
      const prepared = await own.prepare('claude.sign-in', { values: claudeLoginCall(action, method) })
      return 'reason' in prepared ? prepared : own.terminal(prepared)
    }
  }
}
