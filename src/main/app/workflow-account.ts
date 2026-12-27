/**
 * Das Konto eines Auftrags im Workflow (mehrere-konten/08, Q3): Eine neue Session nimmt das Standardkonto des Ordners,
 * eine bestehende läuft in ihrem weiter. Ist es nicht bereit, wartet der Schritt mit dem Zustand als Grund.
 */
import { isAccountHold, type AccountHoldReason } from '../../shared/cli-calls/types'
import { isClaudeInstance } from '../../shared/accounts/instance'
import type { SessionId } from '../../shared/brands'
import type { InstanceId } from '../../shared/sessions/provider-target'
import type { ClaudeCli } from '../ports/claude-cli'
import type { UnattendedAccount } from '../ports/unattended-account'
import type { PromptRequest } from '../workflows'

type Request = Pick<PromptRequest, 'environment' | 'cwd' | 'pastLimit'>
export type WorkflowAccounts = ReturnType<typeof workflowAccounts>

export function workflowAccounts(accounts: UnattendedAccount, cli: Pick<ClaudeCli, 'checkStart'>) {
  async function stop(
    { environment, cwd = environment, pastLimit }: Request,
    account: ReturnType<UnattendedAccount['of']>,
    id?: SessionId
  ): Promise<AccountHoldReason | undefined> {
    // Ein anderer Anbieter prüft sein Konto selbst; nur die Auswahl des Projekts gilt auch für ihn (mehrere-konten/18).
    if (account && !isClaudeInstance(account)) return accounts.stopIn(environment, account, cwd)
    const hold = await accounts.hold(account, environment, cwd)
    // Ein Limit ohne Zeitpunkt hebt der Nutzer auf, indem er den Schritt wiederholt.
    if (hold && !(hold.reason === 'rate-limited' && hold.open && pastLimit)) return hold.reason
    const failure = await cli.checkStart?.({ path: 'claude.background', cwd, unattended: true, account }, id)
    return isAccountHold(failure?.kind) ? failure.kind : undefined
  }
  return {
    /** Das Konto einer neuen Session von Claude oder warum sie wartet; bei einem anderen Anbieter nur, warum. */
    async start(
      request: Request,
      instance: InstanceId
    ): Promise<{ account?: ReturnType<UnattendedAccount['of']> } | { reason: AccountHoldReason }> {
      const claude = isClaudeInstance(instance)
      const account = claude ? accounts.of(request.environment) : instance
      const reason = await stop(request, account)
      if (reason) return { reason }
      return claude ? { account } : {}
    },
    stop,
    /** Warum das Konto einer schon laufenden Session im Projekt nicht gilt: Dann bekommt sie keinen Auftrag mehr (D20). */
    off: ({ environment, cwd = environment }: Request, account: InstanceId) =>
      accounts.stopIn(environment, account, cwd)
  }
}
