import type { CoreFields } from '../core-fields'
/**
 * Haupt-Teil der Kern-Erweiterung Pull Requests (native-pull-requests): Er baut den Dienst der Pull Requests beim
 * ersten Gebrauch aus Teilen des Kerns (`createPullRequests`) und meldet den Bereich `pullRequests` an. Abgeschaltet
 * enden seine Routen.
 */
import { pullRequestsWithContract } from '../../../../shared/plugins/pull-requests/contract'
import { pullRequests } from '../../../../shared/contract/pull-requests'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { Connection } from '../../../ports/connection'
import type { Autopilot } from '../../../autopilot'
import { createPullRequests, ensurePersonal, type PrParts } from '../../../pull-requests'
import { packageTickets, type PackageSources } from '../../routes/package-sources'
import type { CoreContext } from '../core-context'
import { defineMainPlugin } from '../define'

/** Was der Teil aus dem Zusammenbau braucht (`core`); `routeAll` prüft beim Übersetzen, dass `RouteDependencies` es hat. */
interface PullRequestsCore {
  git: PrParts['git']
  files: PrParts['files']
  prProfile: PrParts['prProfile']
  workflows: PrParts['workflows']
  workContexts: PackageSources['workContexts']
  board: PackageSources['board']
  boardConfig: PackageSources['boardConfig']
  ports: { pullRequestGit: PrParts['ports']['pullRequestGit']; prPersonalGit?: PrParts['ports']['prPersonalGit'] }
  autopilot: Pick<Autopilot, 'touch'>
  registry: Pick<WindowRegistry, 'environmentOf'>
}

type Context = CoreContext<PullRequestsCore, Record<never, never>, typeof pullRequestsWithContract>

export const pullRequestsMain = defineMainPlugin(pullRequestsWithContract, {
  fields: {
    git: true,
    files: true,
    prProfile: true,
    workflows: true,
    workContexts: true,
    board: true,
    boardConfig: true,
    ports: { pullRequestGit: true, prPersonalGit: true },
    autopilot: { touch: true },
    registry: { environmentOf: true }
  } satisfies CoreFields<PullRequestsCore>,
  provides: ({ core }: Context) =>
    createPullRequests({ ...core, packageTickets: (root, target, id) => packageTickets(core, root, target, id) }),
  routes(router, { core }, { provided: service }) {
    const root = (sender: Connection) => core.registry.environmentOf(sender)?.path
    const absent = { reason: 'unavailable' } as const
    return {
      pullRequests: router.area(pullRequests, {
        personal: (_, sender) => {
          const path = root(sender)
          return path ? ensurePersonal(core, path, service) : Promise.resolve(absent)
        },
        list: (_, sender) => {
          const path = root(sender)
          return path ? service.list(path) : Promise.resolve(absent)
        },
        inspect: ({ id }, sender) => {
          const path = root(sender)
          return path ? service.inspect(path, id) : Promise.resolve(absent)
        },
        create: (input, sender) => {
          const path = root(sender)
          return path ? service.create(path, input) : Promise.resolve(absent)
        },
        change: async ({ revision, action }, sender) => {
          const path = root(sender)
          if (!path) return absent
          const outcome = await service.change(path, revision, action)
          if ('value' in outcome && action.kind !== 'link-session') core.autopilot.touch(path)
          return outcome
        }
      })
    }
  }
})
