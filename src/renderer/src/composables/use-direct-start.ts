import type { CloudAction } from '../../../shared/sessions/cloud'
import type { ProviderTarget } from '../../../shared/sessions/provider-target'
import { useProviderSettingsStore } from '../stores/provider-settings'
import { useCloudTargetsStore } from '../stores/cloud-targets'
import { useEnvironmentStore } from '../stores/environment'
import { useShellsStore, type DirectStart } from '../stores/shells'

export type { DirectStart }

/** Dialog und Schnellstart merken das Ziel erst nach einem erfolgreichen Terminalstart. */
export function useDirectStart() {
  const shells = useShellsStore()
  const preferences = useProviderSettingsStore()
  return async (target: ProviderTarget, input: { prompt: string; name?: string; folder?: string }) => {
    const started = await shells.startAgent({ instanceId: target.instanceId, ...input })
    if ('value' in started) void preferences.remember(target)
    return started
  }
}

/** Eine Cloud-Aktion ändert die gemerkte Wahl für lokale Sitzungen nicht. */
export function useCloudStart() {
  const shells = useShellsStore()
  const targets = useCloudTargetsStore()
  const environment = useEnvironmentStore()
  return async (input: { instanceId: string; prompt: string; cloud: CloudAction }) => {
    const here = environment.staysHere()
    const reply = await shells.startAgent(input)
    if ('value' in reply && here()) targets.remember(input.cloud)
    return reply
  }
}
