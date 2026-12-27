/**
 * Was der Rechner für eine Session vom Handy anbietet (remote-control/10): Anbieter mit Modellen, Aufwand und den zwei
 * Berechtigungen, die es vom Handy gibt. Derselbe Blick prüft vor dem Start die Wahl des Handys noch einmal.
 */
import { safeParse } from 'valibot'
import { isClaudeInstance } from '../../shared/accounts/instance'
import type { AbsolutePath } from '../../shared/brands'
import type { RemoteProvider } from '../../shared/remote'
import { notOffered, offerOf } from '../../shared/remote/offer'
import type { NativeSnapshot } from '../../shared/sessions/native-session'
import { providerId } from '../../shared/sessions/native-values'
import type { NativeSessions } from '../sessions'

type ProviderId = NativeSnapshot['providerId']

export function remoteProviders(
  sessions: NativeSessions,
  /** Das Standardkonto des Ordners für Claude; ohne lesbares keines. */
  account: (root: AbsolutePath) => string | undefined
) {
  /** Die Anbieter, die in diesem Projekt freigegeben sind; bei Claude genau das Standardkonto des Ordners. */
  function allowed(root: AbsolutePath) {
    const others = sessions.mailProviders.map(({ id }) => id).filter((id) => !isClaudeInstance(id))
    const claude = safeParse(providerId, account(root))
    return [...(claude.success ? [claude.output] : []), ...others].filter((id) => sessions.canProbe(root, id))
  }
  async function offered(root: AbsolutePath, id: ProviderId): Promise<RemoteProvider> {
    const provider = sessions.providerFor(id)
    if (!provider) return notOffered(id, 'unavailable')
    const access = await provider.connection()
    if (access.state === 'sign-in-required' || access.state === 'signing-in') return notOffered(id, 'signed-out')
    if (access.state !== 'ready') return notOffered(id, 'unavailable')
    const reply = await provider.capabilities()
    if ('reason' in reply || !sessions.canProbe(root, id)) return notOffered(id, 'unavailable')
    return offerOf(id, sessions.permittedOptions(root, id, reply.value))
  }
  return {
    list: (root: AbsolutePath) =>
      Promise.all(allowed(root).map((id) => offered(root, id).catch(() => notOffered(id, 'unavailable')))),
    /** Der eine Anbieter, wie er jetzt ist; nichts, wenn er im Projekt nicht (mehr) zur Wahl steht. */
    async find(root: AbsolutePath, id: string): Promise<(RemoteProvider & { instance: ProviderId }) | undefined> {
      const instance = allowed(root).find((item) => item === id)
      return instance && { ...(await offered(root, instance)), instance }
    }
  }
}
