import { isFurtherAccount } from '../../../shared/accounts/instance'
import { providers } from '../../../shared/contract/providers'
import type { ScopeOf } from '../../page/connection-scope'
import type { Connection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import type { ProviderRegistry, ProviderPolicy, ProviderPreferencesPort } from '../../providers'
import type { AppRouter } from '../sender'

export function routeProviders(
  router: AppRouter,
  registry: ProviderRegistry,
  windows: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf,
  policy?: ProviderPolicy,
  preferences?: ProviderPreferencesPort,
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
    quota: async ({ instanceId, age }, page) => {
      const root = rootOf(page)
      const empty = { instanceId, source: 'unavailable' as const, windows: [] }
      if (!root) return empty
      const result = await registry.quota.read(instanceId, age)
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
    executable: (_action, page) => {
      if (!rootOf(page) || !preferences) return unavailable
      return preferences.executable()
    },
    targets: (which, page) => {
      if (!rootOf(page)) return []
      const targets = which === 'all' && preferences ? preferences.registered() : registry.targets()
      // Ein Ziel nennt den Anbieter; sein Konto wählt der Startdialog oder das Standardkonto (mehrere-konten/08).
      return targets.filter(({ instanceId }) => !isFurtherAccount(instanceId))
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
