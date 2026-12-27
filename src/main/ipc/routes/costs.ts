/**
 * Anfragen der Ansicht „Kosten“ (kosten/06, 07, 08, 09): Die Route reicht nur durch, an
 * `CostRequests` (`src/main/costs/cost-requests.ts`, gebaut in `costRequestsOf`, `cost-requests-parts.ts`):
 * Abo und Stand je Fenster, Preise, „Für das Team speichern“, „CSV exportieren“ über den Speichern-Dialog.
 */
import { costs } from '../../../shared/contract/costs'
import type { CostRequests } from '../../costs'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import { environmentPathIn } from './window'

export function routeCosts(
  router: AppRouter,
  requests: CostRequests,
  registry: Pick<WindowRegistry, 'environmentOf'>
): Disposable {
  const environmentOf = environmentPathIn(registry)
  const routes = router.area(costs, {
    watch: (_input, sender) => requests.watch(sender),
    unwatch: (_input, sender) => requests.unwatch(sender),
    snapshot: (_input, sender) => requests.snapshot(environmentOf(sender)),
    prices: () => requests.prices(),
    setPrices: (edit) => requests.setPrices(edit),
    saveTeamSnapshot: (_input, sender) => requests.saveTeamSnapshot(sender),
    machineLabel: () => requests.machineLabel(),
    renameMachine: ({ label }) => requests.renameMachine(label),
    exportCsv: (input, sender) => requests.exportCsv(sender, input)
  })
  return {
    dispose() {
      routes.dispose()
      requests.dispose()
    }
  }
}
