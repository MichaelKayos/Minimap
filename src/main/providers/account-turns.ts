/**
 * Züge ohne Wahl eines Kontos (mehrere-konten/08): die Assistenten des Studios und der Workflows. Jeder läuft im
 * Standardkonto des Ordners, in dem er arbeitet; ist es entfernt oder nicht lesbar, beginnt er nicht.
 */
import type { AgentProvider, AgentTurns } from '../ports/agent-provider'
import type { ProviderPolicy } from './policy'
import type { UnattendedAccount } from '../ports/unattended-account'

export function accountTurns(
  accounts: Pick<UnattendedAccount, 'of'>,
  agentOf: (id: string) => Pick<AgentProvider, 'turns'> | undefined,
  policy: Pick<ProviderPolicy, 'turns' | 'accountStop'>
): AgentTurns {
  return {
    async *startTurn(input, signal) {
      const account = accounts.of(input.cwd)
      const turns = account && agentOf(account)?.turns
      if (!turns) yield { kind: 'failure', reason: 'account-missing' }
      else {
        const off = policy.accountStop(input.cwd, account)
        if (off) yield { kind: 'failure', reason: off }
        else yield* policy.turns(turns, account).startTurn(input, signal)
      }
    }
  }
}
