/**
 * Baut aus dem Zusammenbau die Anfragen der Ansicht „Kosten“ (kosten/06–09) für `routeCosts`: die Ansicht mit
 * Workflow-Konfiguration, Board, Epic-Verknüpfungen (kosten/13), Session-Liste und den Momentaufnahmen fürs Team,
 * dazu ihre Anmeldungen bei Session-Liste und Board. Was die Anfragen tun, steht in `src/main/costs/cost-requests.ts`.
 */
import type { AbsolutePath } from '../../../shared/brands'
import {
  createCostRequests,
  createCostView,
  createTeamFiles,
  watchTeamFolder,
  type CostParts,
  type CostRequests,
  type CostView
} from '../../costs'
import type { ScopeOf } from '../../page/connection-scope'
import type { AppData } from '../../ports/app-data'
import type { Disposable } from '../../ports/disposable'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { FileWatcher } from '../../ports/file-watcher'
import type { DialogHost } from '../../ports/host-dialog'
import type { HostPlatform } from '../../ports/host-platform'
import type { Logger } from '../../ports/logger'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Sessions } from '../../sessions'
import { createEpicSessions, workflowConfigOf, type Board } from '../../workflow'

/** Was die Anfragen der Ansicht „Kosten“ aus dem Zusammenbau brauchen (`RouteDependencies`). */
export interface CostRequestNeeds {
  costs: CostParts
  board: Pick<Board, 'read'> & { watch: Pick<Board['watch'], 'onSnapshot'> }
  list: Pick<Sessions, 'environmentSessions' | 'onListed'>
  appData: AppData
  files: EnvironmentFiles
  watcher: FileWatcher
  platform: Pick<HostPlatform, 'machineName'>
  registry: Pick<WindowRegistry, 'environmentOf'>
  scopes: { scopeOf: ScopeOf }
  system: { dialog: Pick<DialogHost, 'chooseSaveFile' | 'writeChosenFile'> }
  log: Pick<Logger, 'error'>
}

/** Die Ansicht mit ihren Anmeldungen bei Session-Liste und Board. */
function costViewOf(parts: CostRequestNeeds): CostView & Disposable {
  const epicSessions = createEpicSessions(parts.appData)
  const view = createCostView({
    book: parts.costs.book,
    prices: parts.costs.prices,
    configOf: (environment) => workflowConfigOf(parts, environment),
    boardOf: (environment, root) => parts.board.read(environment, root),
    epicLinksOf: (environment) => epicSessions.of(environment),
    sessionsOf: (environment) => parts.list.environmentSessions(environment),
    registry: parts.registry,
    scopeOf: parts.scopes.scopeOf,
    log: parts.log,
    now: () => new Date(),
    team: createTeamFiles({
      files: parts.files,
      machineName: () => parts.platform.machineName(),
      log: parts.log,
      now: () => new Date()
    }),
    watchTeam: watchTeamFolder(parts.watcher, parts.log)
  })
  const touch = (environment: AbsolutePath) => view.touch(environment)
  const listeners = [parts.list.onListed(touch), parts.board.watch.onSnapshot(touch)]
  return {
    ...view,
    dispose() {
      for (const listener of listeners) listener.dispose()
      view.dispose()
    }
  }
}

/** Die Anfragen der Ansicht „Kosten“; die Ansicht entsteht erst mit der ersten, die sie braucht. */
export function costRequestsOf(parts: CostRequestNeeds): CostRequests {
  return createCostRequests({
    costs: parts.costs,
    view: () => costViewOf(parts),
    dialog: parts.system.dialog,
    log: parts.log
  })
}
