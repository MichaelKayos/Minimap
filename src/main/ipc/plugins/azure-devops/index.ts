/**
 * Haupt-Teil der Kern-Erweiterung Azure DevOps: baut beim ersten Gebrauch die Dienste der Verbindungen (azure-devops/02)
 * und des Backlogs (azure-devops/03, 04, 05) aus den Ports `azureDevOps` und `azureOrigin`, dazu die Pull Requests
 * (azure-devops/06, 10, 11) mit dem schreibenden Port `azurePullRequestWrites`. Bestätigungen und Zeit des letzten
 * Abrufs liegen in den Daten der Erweiterung (`api.data`). Prüfung und Abruf enden mit dem Fenster, das sie begann, und
 * mit der Erweiterung; der Fortschritt geht an alle Fenster des Ordners, eine Rückfrage nur an das, das abruft.
 */
import type { AbsolutePath, ConnectionId } from '../../../../shared/brands'
import type { BacklogState } from '../../../../shared/azure-devops/backlog'
import { azureDevOps } from '../../../../shared/contract/azure-devops'
import { azureDevOpsWithContract } from '../../../../shared/plugins/azure-devops/contract'
import {
  createAzureBacklog,
  createAzureConnections,
  createAzurePullRequests,
  createBacklogWatch,
  createConfirmations,
  createFetchLog,
  createKeptAnswers,
  createFolderRecords,
  createOverwriteQuestions,
  createTeamRecords,
  type AzureConnectionsParts,
  type BacklogFiles,
  type FetchWindow,
  type BacklogWatch
} from '../../../azure-devops'
import type { AppFiles } from '../../../host'
import { whileOpen, WindowPart, type ConnectionScopes } from '../../../page/connection-scope'
import { publish } from '../../../page/publish'
import type { AzureDevOps, ReadOriginUrl } from '../../../ports/azure-devops'
import type { AzurePullRequestWrites } from '../../../ports/azure-pull-request-writes'
import type { Connection } from '../../../ports/connection'
import type { FileWatcher } from '../../../ports/file-watcher'
import type { Logger } from '../../../ports/logger'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { CoreContext } from '../core-context'
import type { CoreFields } from '../core-fields'
import { defineMainPlugin } from '../define'

/** Was der Teil aus dem Zusammenbau braucht (`core`); `routeAll` prüft beim Übersetzen, dass `RouteDependencies` es hat. */
interface AzureDevOpsCore {
  ports: {
    azureDevOps(appFiles: Pick<AppFiles, 'file'>): AzureDevOps
    azurePullRequestWrites(appFiles: Pick<AppFiles, 'file'>): AzurePullRequestWrites
    azureOrigin: ReadOriginUrl
  }
  /** Der private Ordner für die Bodys der Aufrufe (azure-devops/03). */
  appFiles: Pick<AppFiles, 'file'>
  files: AzureConnectionsParts['files'] & BacklogFiles
  watcher: FileWatcher
  log: Pick<Logger, 'error'>
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>
  scopes: Pick<ConnectionScopes, 'scopeOf'>
}

type Context = CoreContext<AzureDevOpsCore, Record<never, never>, typeof azureDevOpsWithContract>

export const azureDevOpsMain = defineMainPlugin(azureDevOpsWithContract, {
  fields: {
    ports: { azureDevOps: true, azurePullRequestWrites: true, azureOrigin: true },
    appFiles: { file: true },
    files: true,
    watcher: true,
    log: true,
    registry: { environmentOf: true, environmentPages: true },
    scopes: { scopeOf: true }
  } satisfies CoreFields<AzureDevOpsCore>,
  provides({ api, core, own }: Context) {
    const azure = core.ports.azureDevOps(core.appFiles)
    const { files } = core
    const records = createFolderRecords(api.data)
    const connections = own(
      createAzureConnections({
        azure,
        readOrigin: core.ports.azureOrigin,
        files,
        confirmations: createConfirmations(records)
      })
    )
    const questions = createOverwriteQuestions<ConnectionId>()
    /** Der Stand, wie ihn dieses Fenster zeigt. */
    const viewed = (state: BacklogState, { id }: Pick<Connection, 'id'>): BacklogState => {
      const question = questions.of(id)
      return question ? { ...state, question } : state
    }
    const backlog = own(
      createAzureBacklog({
        azure,
        files,
        confirmed: (root) => connections.confirmed(root),
        log: createFetchLog(records),
        answers: createKeptAnswers(records),
        teams: createTeamRecords(records),
        now: () => Date.now(),
        announce(root, state) {
          for (const { environment, page } of core.registry.environmentPages())
            if (environment.path === root) publish(page, azureDevOps.backlogChanged, viewed(state, page))
        }
      })
    )
    const pullRequests = own(
      createAzurePullRequests({
        azure,
        writes: core.ports.azurePullRequestWrites(core.appFiles),
        readOrigin: core.ports.azureOrigin,
        confirmed: (root) => connections.confirmed(root)
      })
    )
    const watches = own(new WindowPart<BacklogWatch>())
    const { watcher, log } = core
    /** Der Wächter der Dateien für dieses Fenster; er endet mit ihm. */
    const watchOf = (window: Connection): BacklogWatch =>
      watches.of(core.scopes.scopeOf(window), () =>
        createBacklogWatch({
          watcher,
          log,
          read: (root) => backlog.state(root),
          busy: (root) => backlog.busy(root)
        })
      )
    return { connections, backlog, pullRequests, questions, viewed, watchOf }
  },
  routes(router, { core }, { provided: { connections, backlog, questions, viewed, watchOf } }) {
    const root = (sender: Connection): AbsolutePath | undefined => core.registry.environmentOf(sender)?.path
    return {
      azureDevOps: router.area(azureDevOps, {
        state: async (_, sender) => {
          const path = root(sender)
          return path ? connections.state(path) : { kind: 'none' }
        },
        connect: async (input, sender) => {
          const path = root(sender)
          if (!path) return { reason: 'unavailable' }
          return whileOpen(core.scopes.scopeOf(sender), (signal) => connections.connect(path, input, signal))
        },
        cancel: async (_, sender) => {
          const path = root(sender)
          if (path) await connections.cancel(path)
        },
        disconnect: async (input, sender) => {
          const path = root(sender)
          return path ? connections.disconnect(path, input) : { reason: 'unavailable' }
        },
        backlog: async (_, sender) => {
          const path = root(sender)
          return path ? viewed(await backlog.state(path), sender) : { items: 0, edited: 0 }
        },
        items: async (_, sender) => {
          const path = root(sender)
          return path ? backlog.items(path) : []
        },
        teams: async (_, sender) => {
          const path = root(sender)
          return path ? backlog.teams(path) : { teams: [] }
        },
        chooseTeam: async ({ team }, sender) => {
          const path = root(sender)
          if (path) await backlog.chooseTeam(path, team)
        },
        watch: (_, sender) => {
          const path = root(sender)
          const report = (state: BacklogState): void =>
            void publish(sender, azureDevOps.backlogChanged, viewed(state, sender))
          if (path) watchOf(sender).start(path, report)
        },
        unwatch: (_, sender) => watchOf(sender).dispose(),
        fetch: async (_, sender) => {
          const path = root(sender)
          if (!path) return { reason: 'unavailable' }
          const ask: FetchWindow['ask'] = async (files, signal) => {
            const answered = questions.ask(sender.id, files, signal)
            const state = await backlog.state(path)
            // Die Antwort oder ein Abbruch kann schneller sein als das Lesen des Stands.
            if (questions.of(sender.id)) publish(sender, azureDevOps.backlogChanged, viewed(state, sender))
            return answered
          }
          return whileOpen(core.scopes.scopeOf(sender), (signal) => backlog.fetch(path, { signal, ask }))
        },
        answerOverwrite: ({ question, answer }, sender) => questions.answer(sender.id, question, answer),
        cancelFetch: async (_, sender) => {
          const path = root(sender)
          if (path) await backlog.cancel(path)
        }
      })
    }
  },
  capabilities: { 'pull-request-source': ({ provided }) => provided.pullRequests }
})
