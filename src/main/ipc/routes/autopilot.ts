/**
 * Der Autopilot (always-on-agents/04): Konfiguration, Stand, „Erneut starten“,
 * „Fortsetzen“ und ob der Dialog offen ist (Q47) für den Ordner des Fensters.
 */
import { autopilot as contract } from '../../../shared/contract/autopilot'
import type { Autopilot } from '../../autopilot'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import { environmentPathIn } from './window'

export function routeAutopilot(
  router: AppRouter,
  autopilot: Pick<Autopilot, 'configOf' | 'saveConfig' | 'stateOf' | 'retry' | 'resume' | 'dialog'>,
  registry: Pick<WindowRegistry, 'environmentOf'>
): Disposable {
  const environmentPathOf = environmentPathIn(registry)
  return router.area(contract, {
    config: (_input, sender) => autopilot.configOf(environmentPathOf(sender)),
    saveConfig: (config, sender) => autopilot.saveConfig(environmentPathOf(sender), config),
    state: (_input, sender) => autopilot.stateOf(environmentPathOf(sender)),
    retry: ({ ticket }, sender) => autopilot.retry(environmentPathOf(sender), ticket),
    resume: (_input, sender) => autopilot.resume(environmentPathOf(sender)),
    dialog: ({ open }, sender) => autopilot.dialog(environmentPathOf(sender), sender, open)
  })
}
