/**
 * Port „Anmeldebefehl eines Anbieters“ (mehrere-konten/07): was seine CLI anbietet und der Befehl für die PTY im Ordner
 * des Kontos. Umgesetzt für Claude in `adapters/claude-account/login-command.ts` und für Codex
 * in `adapters/codex/account.ts`.
 */
import type { LoginAction, LoginMethod, LoginOptions } from '../../shared/accounts/login'
import type { StartRefusal } from '../../shared/cli-calls/types'
import type { Refused } from '../../shared/file-problem'
import type { TerminalCommand } from './agent-provider'

export interface AccountLoginCommands {
  /** `undefined`: Die Hilfe der CLI ließ sich nicht lesen. Wirft nie. */
  options(): Promise<LoginOptions | undefined>
  /** Der Befehl mit dem Ordner des Kontos `id`; `method` zählt nur beim Anmelden. */
  command(id: string, action: LoginAction, method: LoginMethod): Promise<TerminalCommand | Refused<StartRefusal>>
}
