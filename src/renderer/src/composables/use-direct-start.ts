import type { ProviderTarget } from '../../../shared/sessions/provider-target'
import { useProviderSettingsStore } from '../stores/provider-settings'
import { useShellsStore } from '../stores/shells'

/** Dialog und Schnellstart merken das Ziel erst nach einem erfolgreichen Terminalstart. */
export function useDirectStart() {
  const shells = useShellsStore()
  const preferences = useProviderSettingsStore()
  return async (target: ProviderTarget, input: { prompt: string; name?: string; folder?: string }) => {
    const started = await shells.startAgent({ instanceId: target.instanceId, ...input })
    if (started) void preferences.remember(target)
    return started
  }
}
