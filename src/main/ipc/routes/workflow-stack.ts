/** Der Weg des Stapels (workflows/90) aus der Durchsicht der Fastlane in die Fenster. */
import { workflowRuns } from '../../../shared/contract/workflow-runs'
import { createWindowViews } from '../../page/window-views'
import type { WindowRegistry } from '../../ports/window-registry'
import type { createFastlane } from '../../workflows'

type Overview = ReturnType<ReturnType<typeof createFastlane>['overview']>

/** Der Stapel des Rechners an die Fenster (workflows/90): jedem dieselbe Arbeit aller offenen Umgebungen. */
export function createStackViews(overview: () => Overview, registry: Pick<WindowRegistry, 'environmentPages'>) {
  return createWindowViews(registry, workflowRuns.stackChanged, () => {
    const { lane, works, haltedTickets } = overview()
    return (named) => {
      const placed = <T extends Overview['works'][number] | NonNullable<Overview['lane']>>({
        environment,
        ...rest
      }: T) => ({
        ...rest,
        ...named(environment)
      })
      const halted = haltedTickets.filter(({ environment }) => named(environment).own)
      return {
        ...(lane && { lane: placed(lane) }),
        works: works.map((one) => placed(one)),
        haltedTickets: halted.map(({ ticket }) => ticket)
      }
    }
  })
}
