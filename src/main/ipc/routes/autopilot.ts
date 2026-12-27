/**
 * Der Autopilot (always-on-agents/04): Konfiguration, Stand, „Erneut starten“,
 * „Fortsetzen“, „Auswahl ins Repo übernehmen“ (always-on-agents/20) und ob der
 * Dialog offen ist (Q47) für den Ordner des Fensters.
 */
import { autopilot as contract } from '../../../shared/contract/autopilot'
import type { prAutomation } from './pr-automation'
import type { Autopilot } from '../../autopilot'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import { environmentPathIn } from './window'

export function routeAutopilot(
  router: AppRouter,
  autopilot: Pick<Autopilot, 'configOf' | 'saveConfig' | 'stateOf' | 'retry' | 'resume' | 'adoptSelection' | 'dialog'> &
    Partial<Pick<Autopilot, 'selectPr'>>,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  target?: ReturnType<typeof prAutomation>
): Disposable {
  const environmentPathOf = environmentPathIn(registry)
  const unavailable = { reason: 'unavailable' } as const
  return router.area(contract, {
    prOptions: async ({ id }, sender) => (target ? target.options(environmentPathOf(sender), id) : unavailable),
    savePrOptions: async (input, sender) =>
      target ? target.options(environmentPathOf(sender), input.id, input) : unavailable,
    prPreview: async ({ id }, sender) => {
      if (!target || !autopilot.selectPr) return unavailable
      const env = environmentPathOf(sender)
      const result = await autopilot.selectPr(env, () => target.target(env, id))
      return 'started' in result ? unavailable : result
    },
    prStart: async (batch, sender) => {
      if (!target || !autopilot.selectPr) return unavailable
      const env = environmentPathOf(sender)
      const result = await autopilot.selectPr(
        env,
        async () => {
          const scope = await target.target(env, batch.binding.id, batch)
          return sender.isClosed() || environmentPathOf(sender) !== env ? unavailable : scope
        },
        batch
      )
      return 'binding' in result ? unavailable : result
    },
    config: (_input, sender) => autopilot.configOf(environmentPathOf(sender)),
    saveConfig: (config, sender) => autopilot.saveConfig(environmentPathOf(sender), config),
    state: (_input, sender) => autopilot.stateOf(environmentPathOf(sender)),
    retry: ({ ticket }, sender) => autopilot.retry(environmentPathOf(sender), ticket),
    resume: (_input, sender) => autopilot.resume(environmentPathOf(sender)),
    adoptSelection: (_input, sender) => autopilot.adoptSelection(environmentPathOf(sender)),
    dialog: ({ open }, sender) => autopilot.dialog(environmentPathOf(sender), sender, open)
  })
}
