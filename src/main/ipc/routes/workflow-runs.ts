import { poll } from '../../../shared/util/follow'
import type { GitCli } from '../../ports/git-cli'
import type { AbsolutePath } from '../../../shared/brands'
import { workflowRuns } from '../../../shared/contract/workflow-runs'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Page } from '../../ports/page'
import type { AppData } from '../../ports/app-data'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { WorkflowCipher } from '../../ports/workflow-cipher'
import { publish } from '../../page/publish'
import {
  projectEvents,
  createRunMonitor,
  createWorkflowLibrary,
  type WorkflowExecutor,
  type WorkflowAuthority,
  type PrepareWorkspace
} from '../../workflows'
import type { AppRouter } from '../sender'
import { environmentPathIn } from './window'

export interface RunActors {
  prepareWorkspace?: PrepareWorkspace | undefined
  executors: WorkflowExecutor[]
  authority: WorkflowAuthority
}
interface Options {
  gitCli: Pick<GitCli, 'head'>
  files: EnvironmentFiles
  appData: AppData
  registry: WindowRegistry
  workflowCipher?: WorkflowCipher | undefined
  workflowActors?: RunActors | undefined
}

export function routeWorkflowRuns(router: AppRouter, parts: Options) {
  const path = environmentPathIn(parts.registry)
  let closed = false
  const polls = new Set<ReturnType<typeof poll>>()
  const monitors = new Map<AbsolutePath, ReturnType<typeof createRunMonitor>>()
  function monitor(sender: Page) {
    const environment = path(sender)
    const existing = monitors.get(environment)
    if (existing) return existing
    const local = createRunMonitor({
      environment,
      triggers: projectEvents(environment, parts.files, parts.gitCli),
      owns: (page) =>
        !closed && !!page && !page.isDestroyed() && parts.registry.environmentOf(page)?.path === environment,
      data: parts.appData,
      library: createWorkflowLibrary(parts.files, environment),
      cipher: parts.workflowCipher,
      prepareWorkspace: parts.workflowActors?.prepareWorkspace,
      executors: parts.workflowActors?.executors ?? [],
      authority: parts.workflowActors?.authority ?? (() => ({ allowed: false, connected: false, level: 'read-only' })),
      changed(runId) {
        for (const item of parts.registry.environmentPages()) {
          if (item.environment.path === environment) publish(item.page, workflowRuns.changed, runId)
        }
      }
    })
    monitors.set(environment, local)
    polls.add(
      poll({
        ms: 5000,
        look: async () => parts.registry.environmentPages().find((item) => item.environment.path === environment)?.page,
        same: () => false,
        async apply(page, live) {
          if (live()) await local.tick(page)
          return true
        },
        failed: () => {
          /* Beim nächsten Poll bleibt der letzte dauerhafte Prüfpunkt maßgeblich. */
        }
      })
    )
    return local
  }
  const routes = router.area(workflowRuns, {
    triggers: (_, sender) => monitor(sender).triggers.status(),
    activate: (input, sender) => monitor(sender).triggers.activate(input),
    deactivate: (input, sender) => monitor(sender).triggers.deactivate(input.file),
    catchUp: (input, sender) => monitor(sender).triggers.catchUp(input, sender),
    list: async (_, sender) => {
      const local = monitor(sender)
      await local.ready
      return local.list()
    },
    preview: (input, sender) => monitor(sender).preview(input),
    testService: (input, sender) => monitor(sender).testService(input, sender),
    start: (input, sender) => monitor(sender).start(input, sender),
    control: (input, sender) => monitor(sender).control(input, sender),
    revoke: (input, sender) => monitor(sender).revoke(input.file),
    saveSecret: (input, sender) => monitor(sender).saveSecret(input.name, input.value)
  })
  return {
    dispose() {
      closed = true
      for (const timer of polls) timer.close()
      routes.dispose()
    }
  }
}
