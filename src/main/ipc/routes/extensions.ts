import type { AbsolutePath, SessionId } from '../../../shared/brands'
import { extensions } from '../../../shared/contract/extensions'
import { permittedNativeProfiles } from '../../../shared/sessions/native-provider'
import type { ExtensionResponse, ExtensionTarget } from '../../../shared/sessions/native-extensions'
import { WindowPart, type ScopeOf } from '../../page/connection-scope'
import type { Connection } from '../../ports/connection'
import type { NativeExtensions } from '../../ports/native-extensions'
import type { NativeSessions } from '../../sessions'
import type { AppRouter } from '../sender'
import { extensionFlow } from './extension-flow'

const denied = { reason: 'denied' } as const
const busy = { reason: 'busy' } as const
type Dependencies = {
  sessions: NativeSessions
  rootOf(page: Connection): AbsolutePath | undefined
  owns(page: Connection, id: SessionId): boolean
  scopeOf: ScopeOf
  service: NativeExtensions | undefined
}
type Item = Extract<ReturnType<NativeSessions['find']>, { value: unknown }>['value']
async function qualified(sessions: NativeSessions, item: Item, target: ExtensionTarget) {
  const provider = sessions.providerFor(item.snapshot.providerId)
  if (!provider) return false
  const auth = await provider.connection()
  if (auth.state !== 'ready' || auth.accountId !== item.snapshot.accountId) return false
  const result = await provider.capabilities(item.snapshot.sessionId)
  if ('reason' in result) return false
  const { value } = result
  return (
    permittedNativeProfiles(value).includes('approval') &&
    value.features['command-approval'] === 'confirmed' &&
    value.models.some((row) => row.id === target.model)
  )
}

// Jede Freigabe gehört zur Session im aktuellen Fensterbereich. Für einen
// lokalen Server gelten dieselben Eigentums- und Ordnergrenzen wie für die Shell.
export function routeExtensions(router: AppRouter, { sessions, scopeOf, rootOf, owns, service }: Dependencies) {
  const flows = new WindowPart<ReturnType<typeof extensionFlow>>()
  return router.area(extensions, {
    async execute(input, page): Promise<ExtensionResponse> {
      if (!service) return { reason: 'unsupported' }
      const scope = scopeOf(page)
      const root = rootOf(page)
      const { sessionId } = input
      if (!scope.alive || !root || !owns(page, sessionId)) return denied
      const found = sessions.find(root, sessionId)
      if ('reason' in found) return denied
      const item = found.value
      const { providerId, sequence } = item.snapshot
      const { cwd, folder } = item.entry
      const flow = flows.of(scope, extensionFlow)
      return flow.handle(service, providerId, input, async (target, signal, act) => {
        function allowed() {
          const present = sessions.find(root!, sessionId)
          if (!scope.alive || rootOf(page) !== root || !owns(page, sessionId) || signal.aborted) return false
          if (
            !('value' in present) ||
            present.value !== item ||
            item.running() ||
            item.snapshot.phase !== 'free' ||
            item.snapshot.sequence !== sequence
          )
            return false
          return sessions.permits(
            root!,
            { instanceId: providerId, kind: 'native', profile: 'approval', model: target.model },
            cwd
          )
        }
        if (!allowed()) return denied
        const run = input.action === 'list' || input.action === 'call'
        const lease = await sessions.claimFolder(root, folder, run)
        if ('reason' in lease) return lease.reason === 'busy' ? busy : denied
        try {
          if (lease.value.path !== cwd || !allowed()) return denied
          if (run && !(await qualified(sessions, item, target))) return denied
          if (!allowed()) return denied
          return await act({ cwd, sessionId, sequence, target, allowed })
        } finally {
          lease.value.dispose()
        }
      })
    }
  })
}
