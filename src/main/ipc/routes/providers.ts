import { providers } from '../../../shared/contract/providers'
import type { ScopeOf } from '../../page/connection-scope'
import type { Connection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import type { ProviderRegistry, ProviderPolicy, ProviderPreferencesPort } from '../../providers'
import type { DialogHost } from '../../ports/host-dialog'
import type { AppRouter } from '../sender'

export function routeProviders(
  router: AppRouter,
  registry: ProviderRegistry,
  windows: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf,
  policy?: ProviderPolicy,
  preferences?: ProviderPreferencesPort,
  dialog?: DialogHost,
  settingsChanged?: () => void
) {
  const rootOf = (page: Connection) => (page.isClosed() ? undefined : windows.environmentOf(page)?.path)
  const missing = { reason: 'missing-environment' } as const
  const unavailable = { reason: 'unavailable' } as const
  function settingsFor(page: Connection) {
    const root = rootOf(page)
    if (root && preferences) return { root, preferences }
  }
  return router.area(providers, {
    quotaIds: (_, page) => (rootOf(page) ? registry.quota.ids() : []),
    quota: async ({ instanceId, force }, page) => {
      const root = rootOf(page)
      const empty = { instanceId, source: 'unavailable' as const, windows: [] }
      if (!root) return empty
      const result = await registry.quota.read(instanceId, force)
      return root === rootOf(page) ? result : empty
    },
    preferences: (_, page) => {
      const settings = settingsFor(page)
      return settings ? settings.preferences.get(settings.root) : unavailable
    },
    savePreferences: (input, page) => {
      const settings = settingsFor(page)
      if (!settings) return unavailable
      const saved = settings.preferences.save(settings.root, input)
      if ('value' in saved) settingsChanged?.()
      return saved
    },
    remember: (target, page) => {
      const settings = settingsFor(page)
      return settings ? settings.preferences.remember(settings.root, target) : unavailable
    },
    executable: (action, page) => {
      const root = rootOf(page)
      if (!root || !preferences) return unavailable
      const scope = scopeOf(page)
      return preferences.executable(
        action,
        () => dialog?.chooseExecutable?.(page) ?? Promise.resolve(null),
        () => scope.alive && rootOf(page) === root
      )
    },
    targets: (which, page) => {
      if (!rootOf(page)) return []
      return which === 'all' && preferences ? preferences.registered() : registry.targets()
    },
    offer: async (input, page) => {
      const root = rootOf(page)
      if (!root) return missing
      const scope = scopeOf(page)
      const probe = () => registry.offer(input)
      const reply = await (policy ? policy.offer(root, input, probe) : probe())
      return scope.alive && rootOf(page) === root ? reply : missing
    }
  })
}
