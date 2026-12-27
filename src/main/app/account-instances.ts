/**
 * Die Instanzen der weiteren Konten (mehrere-konten/04, ADR 0037): Jedes eingetragene Konto steht mit Chat, Turns und
 * Sessions im Register der Anbieter und verschwindet beim Entfernen, ohne Neustart. Ein Konto behält seine Bausteine,
 * auch wenn es umbenannt wird; Kennung und Ordner ändern sich nie. Ob es starten darf, entscheidet das Register.
 */
import { messages } from '../../shared/i18n/current'
import type { ClaudeStatus } from '../../shared/claude-check'
import type { AccountPlace } from '../ports/agent-cli'
import type { AccountQuota } from '../ports/account-quota'
import type { NativeAgentProvider } from '../ports/native-agent-provider'
import type { Disposable } from '../ports/disposable'
import type { ProviderRegistry } from '../providers'
import type { AccountAgent } from './app-parts'
import { createStateSource } from '../page/state-source'
import type { FurtherAccounts } from './account-watchers'
import { backgroundInstance } from './background-instance'

/** `agentOf`: die Bausteine eines weiteren Kontos; `undefined`: nicht eingetragen. */
export interface AccountInstances extends Disposable, FurtherAccounts<AccountAgent> {
  /** Meldet neue Konten an und entfernte ab. */
  sync(accounts: readonly AccountPlace[]): void
}

export function createAccountInstances(
  providers: Pick<ProviderRegistry, 'register' | 'unregister' | 'quota'>,
  status: () => ClaudeStatus,
  agentFor?: (account: AccountPlace) => AccountAgent,
  chatFor?: (account: AccountPlace) => NativeAgentProvider & Disposable,
  quotaFor?: (id: string) => AccountQuota
): AccountInstances {
  type Live = { agent: AccountAgent; folder: string; chat: (NativeAgentProvider & Disposable) | undefined }
  const live = new Map<string, Live>()
  const changes = createStateSource<[]>()

  function add(account: AccountPlace): void {
    if (!agentFor) return
    const agent = agentFor(account)
    const chat = chatFor?.(account)
    if ('reason' in providers.register(backgroundInstance(agent, status, chat)))
      throw new Error(messages().failures.providerRegistry.invalid)
    if (quotaFor) providers.quota.add(quotaFor(account.id))
    live.set(account.id, { agent, folder: account.folder, chat })
  }
  function end(account: Live | undefined): void {
    account?.chat?.dispose()
    account?.agent.dispose?.()
  }
  function drop(id: string): void {
    providers.unregister(id)
    providers.quota.remove(id)
    end(live.get(id))
    live.delete(id)
  }

  return {
    sync(accounts) {
      const gone = [...live.keys()].filter((id) => !accounts.some((account) => account.id === id))
      const fresh = accounts.filter((account) => !live.has(account.id))
      gone.forEach(drop)
      fresh.forEach(add)
      if (gone.length || fresh.length) changes.emit()
    },
    ids: () => [...live.keys()],
    agentOf: (id) => live.get(id)?.agent,
    folderOf: (id) => live.get(id)?.folder,
    onChanged: changes.on,
    dispose() {
      for (const account of live.values()) end(account)
      live.clear()
    }
  }
}
