/**
 * Züge ohne Wahl eines Kontos (mehrere-konten/08): die Assistenten des Studios und der Workflows. Jeder läuft im
 * Standardkonto des Ordners, in dem er arbeitet; ist es entfernt oder nicht lesbar, beginnt er nicht.
 */
import { harnessTurn } from '../ports/harness-turn'
import type { AgentProvider, AgentTurns } from '../ports/agent-provider'
import type { ProviderPolicy } from './policy'
import type { UnattendedAccount } from '../ports/unattended-account'

export function accountTurns(
  accounts: Pick<UnattendedAccount, 'of'>,
  agentOf: (id: string) => Pick<AgentProvider, 'turns'> | undefined,
  policy: Pick<ProviderPolicy, 'turns' | 'accountStop'>,
  source: 'thought' | 'assistant' = 'assistant'
): AgentTurns {
  return {
    async *startTurn(input, signal, mayStart) {
      const account = accounts.of(input.cwd)
      const turns = account && agentOf(account)?.turns
      if (!turns) yield { kind: 'failure', reason: 'account-missing' }
      else {
        const off = policy.accountStop(input.cwd, account)
        if (off) yield { kind: 'failure', reason: off }
        else yield* harnessTurn(policy.turns(turns, account, source), input, signal, undefined, mayStart)
      }
    }
  }
}
