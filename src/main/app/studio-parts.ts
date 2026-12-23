import { createRuntimeInventory } from '../page/runtime-inventory'
import type { LocalEvents } from '../page/local-events'
import type { ProviderRegistry } from '../providers'
import type { AppParts } from './app-parts'
import type { createLifecycle } from './lifecycle'

export function studioRuntimes(
  parts: Pick<AppParts, 'extensionHost' | 'runtimeInventory' | 'watchInventory'>,
  events: LocalEvents,
  providers: Pick<ProviderRegistry, 'targets'>,
  own: ReturnType<typeof createLifecycle>['own']
) {
  const ids = providers.targets('all').map((t) => t.instanceId)
  const runtimes = own(createRuntimeInventory(events, ids, !!parts.extensionHost, parts.watchInventory))
  parts.runtimeInventory?.(runtimes.read)
  return runtimes
}
