import { poll } from '../../../shared/util/follow'
import type { GitCli } from '../../ports/git-cli'
import type { AbsolutePath } from '../../../shared/brands'
import { workflowRuns } from '../../../shared/contract/workflow-runs'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Connection, WindowConnection } from '../../ports/connection'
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
import { createBackgroundChecks, workflowConfigOf, type Board } from '../../workflow'
import type { Worktrees } from '../../git'
import { planIndexes, matchesRepeat, type RepeatInput } from '../../../shared/workflow/repeat-check'
import type { Ticket } from '../../../shared/workflow/model'
import { columnOf, isReviewColumn } from '../../../shared/workflow/board'
import { reviewHead } from '../../git'
import { runningInJournal } from '../../workflows'

export interface RunActors {
  prepareWorkspace?: PrepareWorkspace | undefined
  executors: WorkflowExecutor[]
  authority: WorkflowAuthority
}
interface Options {
  board?: Board
  worktrees?: Pick<Worktrees, 'details' | 'ticketWorktree'> & Partial<Pick<Worktrees, 'onViewsChanged'>>
  gitCli: Pick<GitCli, 'head'>
  files: EnvironmentFiles
  appData: AppData
  registry: WindowRegistry
  workflowCipher?: WorkflowCipher | undefined
  workflowActors?: RunActors | undefined
}

function validRequest(item: Ticket, input: RepeatInput) {
  return matchesRepeat(item, input) && planIndexes(item, input.index)[0] === input.index
}
async function currentReview(parts: Options, environment: AbsolutePath, input: RepeatInput) {
  const { board } = parts
  if (!board) return false
  const config = await workflowConfigOf(parts, environment)
  const snapshot = await board.read(environment, config.root)
  const item = snapshot.tickets.find((t) => t.path === input.path && isReviewColumn(columnOf(t, config), config))
  if (!item) return false
  if (!validRequest(item, input)) return false
  return (await reviewHead(parts.worktrees, environment, item)) === input.head
}

export function routeWorkflowRuns(router: AppRouter, parts: Options) {
  const path = environmentPathIn(parts.registry)
  let closed = false
  const polls = new Set<ReturnType<typeof poll>>()
  const monitors = new Map<AbsolutePath, ReturnType<typeof createRunMonitor>>()
  function monitor(sender: WindowConnection) {
    const environment = path(sender)
    const existing = monitors.get(environment)
    if (existing) return existing
    const local = createRunMonitor({
      manualRepeat: (ticket) => parts.board?.state.reviewHistory?.record(environment, ticket, 'repeat'),
      environment,
      triggers: projectEvents(environment, parts.files, parts.gitCli),
      owns: (page) => !closed && !!page && !page.isClosed() && parts.registry.environmentOf(page)?.path === environment,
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
  function live(root: AbsolutePath, sender: WindowConnection) {
    return !closed && !sender.isClosed() && parts.registry.environmentOf(sender)?.path === root
  }
  async function repeat(root: AbsolutePath, sender: WindowConnection, input: RepeatInput, automatic = false) {
    if (!live(root, sender)) return { reason: 'changed' as const }
    return monitor(sender).repeat(
      input,
      async () => (await currentReview(parts, root, input)) && live(root, sender),
      sender,
      automatic
    )
  }
  const checks = createBackgroundChecks({
    original: (root, ticket) => parts.board?.state.assignments?.read(root, ticket),
    head: async (root, item) => (await reviewHead(parts.worktrees, root, item)) ?? undefined,
    start: (root, page, input) => repeat(root, page, input, true),
    changed(root) {
      for (const { page, environment } of parts.registry.environmentPages()) {
        if (environment.path === root) publish(page, workflowRuns.changed, 'review')
      }
    }
  })
  const board = parts.board
  // Das Board meldet je Verbindung; Prüfläufe starten nur aus einem Fenster dieser Umgebung.
  const windowOf = (connection: Connection) =>
    parts.registry.environmentPages().find(({ page }) => page.id === connection.id)?.page
  const watch = board?.watch?.onSnapshot?.((root, connection, snapshot) => {
    const page = windowOf(connection)
    if (snapshot.problem || !page) return
    void board.state
      .serially('background-checks:' + root, async () => {
        const config = await workflowConfigOf(parts, root)
        if (config.root !== snapshot.root || !live(root, page)) return
        void checks.observe(root, page, snapshot.tickets, config).catch(() => undefined)
      })
      .catch(() => undefined)
  })
  const trees = parts.worktrees?.onViewsChanged?.((path) => {
    const owner = parts.registry.environmentPages().find(({ environment }) => environment.path === path)
    if (owner && live(owner.environment.path, owner.page))
      void checks.retry(owner.environment.path, owner.page).catch(() => undefined)
  })
  const routes = router.area(workflowRuns, {
    basis: ({ runId, head }, sender) => monitor(sender).basis(runId, head),
    repeat: (input, sender) => repeat(path(sender), sender, input),
    triggers: (_, sender) => monitor(sender).triggers.status(),
    activate: (input, sender) => monitor(sender).triggers.activate(input),
    deactivate: (input, sender) => monitor(sender).triggers.deactivate(input.file),
    catchUp: (input, sender) => monitor(sender).triggers.catchUp(input, sender),
    list: async (_, sender) => {
      const local = monitor(sender)
      await local.ready
      const result = local.list()
      const background = checks.status(path(sender))
      return 'items' in result && background.length ? { ...result, background } : result
    },
    preview: (input, sender) => monitor(sender).preview(input),
    testService: (input, sender) => monitor(sender).testService(input, sender),
    start: (input, sender) => monitor(sender).start(input, sender),
    control: (input, sender) => monitor(sender).control(input, sender),
    revoke: (input, sender) => monitor(sender).revoke(input.file),
    saveSecret: (input, sender) => monitor(sender).saveSecret(input.name, input.value)
  })
  return {
    /** Sperrt die Abnahme auch ohne Monitor der Oberfläche, etwa nach einem
     * Neustart: Ein Fenster der Umgebung bekommt seinen Monitor, der unterbrochene
     * Läufe wiederherstellt; entscheidend ist danach allein das Laufjournal. */
    async reviewBusy(root: AbsolutePath, ticket: string) {
      if (checks.busy(root, ticket)) return true
      const owner = parts.registry.environmentPages().find(({ environment }) => environment.path === root)?.page
      const local = monitors.get(root) ?? (owner && live(root, owner) ? monitor(owner) : undefined)
      await local?.ready
      return checks.busy(root, ticket) || runningInJournal(parts.appData, root, ticket)
    },
    dispose() {
      closed = true
      watch?.dispose()
      trees?.dispose()
      for (const timer of polls) timer.close()
      routes.dispose()
    }
  }
}
