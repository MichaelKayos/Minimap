/** Die Anmeldung bei einem Anbieter: höchstens eine zugleich, und sie gehört dem Fenster, das sie begann. */
import type { NativeConnection } from '../../../shared/sessions/native-provider'
import type { ScopeOf } from '../../page/connection-scope'
import type { Connection } from '../../ports/connection'
import type { NativeAgentProvider } from '../../ports/native-agent-provider'

import { isClaudeInstance } from '../../../shared/accounts/instance'
import type { AbsolutePath } from '../../../shared/brands'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import type { NativeSessions } from '../../sessions'
type ProviderId = NativeSnapshot['providerId']
function nativeLogin(scopeOf: ScopeOf) {
  let owner: ReturnType<ScopeOf> | undefined
  return (
    page: Connection,
    provider: NativeAgentProvider,
    // Ausgeschrieben, damit die Regel zum Harness (`tests/lint/harness-grenze.test.ts`) die Methoden sieht.
    method: 'signIn' | 'signOut' | 'cancelSignIn'
  ): NativeConnection | Promise<NativeConnection> => {
    const scope = scopeOf(page)
    if (owner && owner !== scope) return { state: 'signing-in', subscription: false, reason: 'busy' }
    if (method === 'cancelSignIn' && !owner)
      return { state: 'sign-in-required', subscription: false, reason: 'canceled' }
    if (method !== 'signIn') return provider[method]()
    if (owner) return { state: 'signing-in', subscription: false, reason: 'busy' }
    owner = scope
    const cancel = scope.own({
      dispose: () => {
        if (owner === scope) void provider.cancelSignIn()
      }
    })
    return provider.signIn().finally(() => {
      scope.disown(cancel)
      if (owner === scope) owner = undefined
    })
  }
}

/** Verfügbarkeit und Anmeldung gelten immer für die aktuelle Umgebung des Fensters. */
export function nativeAccess(
  scopeOf: ScopeOf,
  rootOf: (page: Connection) => AbsolutePath | undefined,
  sessions: NativeSessions,
  mail: { revokeProvider(id: ProviderId): void }
) {
  const managesLogin = (id: string) => !isClaudeInstance(id)
  const login = nativeLogin(scopeOf)
  function access(
    page: Connection,
    id: ProviderId,
    method: 'connection' | 'signIn' | 'signOut' | 'cancelSignIn'
  ): NativeConnection | Promise<NativeConnection> {
    const root = rootOf(page)
    const provider = sessions.providerFor(id)
    if (!root || !provider || (method !== 'connection' && !managesLogin(id)))
      return { state: 'unavailable', subscription: false, reason: 'unsupported' }
    if ((method === 'connection' || method === 'signIn') && !sessions.canProbe(root, id))
      return { state: 'unavailable', subscription: false, ...sessions.refusal(root, id) }
    if (method === 'connection') return provider.connection()
    return changeLogin(page, id, provider, method)
  }
  function changeLogin(
    page: Connection,
    id: ProviderId,
    provider: NativeAgentProvider,
    method: 'signOut' | 'signIn' | 'cancelSignIn'
  ): NativeConnection | Promise<NativeConnection> {
    if (method === 'signOut' && sessions.runningCount(undefined, id))
      return { state: 'unavailable', subscription: false, reason: 'busy' }
    if (method === 'signOut') mail.revokeProvider(id)
    return login(page, provider, method)
  }

  return access
}
