import type { BoardConfig } from '../../ports/board-config'
import { poll } from '../../../shared/util/follow'
import { asObject } from '../../../shared/util/as-object'
import type { AbsolutePath, EventId } from '../../../shared/brands'
import { workflowRuns } from '../../../shared/contract/workflow-runs'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Connection, WindowConnection } from '../../ports/connection'
import type { WorkflowProfile } from '../../ports/workflow-profile'
import type { EventSink } from '../../ports/event-sink'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { WorkflowCipher } from '../../ports/workflow-cipher'
import type { WorkflowDecisions } from '../../ports/workflow-decisions'
import { publish } from '../../page/publish'
import {
  projectEvents,
  createRunMonitor,
  createWorkflowLibrary,
  type Interceptors,
  type WorkflowExecutor,
  type WorkflowAuthority,
  type PrepareWorkspace
} from '../../workflows'
import type { AppRouter } from '../sender'
import { environmentPathIn, windowStillIn } from './window'
import { createBackgroundChecks, workflowConfigOf, type Board } from '../../workflow'
import type { GitReview, GitWorkflow, GitWorktrees } from '../../ports/git'
import { planIndexes, matchesRepeat, type RepeatInput } from '../../../shared/workflow/repeat-check'
import type { Ticket } from '../../../shared/workflow/model'
import { columnOf, isReviewColumn } from '../../../shared/workflow/board'
import { runningInJournal, type JournalPage } from '../../workflows'
import type { CoreEvent } from '../../../shared/contract/events'

export interface RunActors {
  prepareWorkspace?: PrepareWorkspace | undefined
  executors: WorkflowExecutor[]
  authority: WorkflowAuthority
}
interface Options {
  trackActivity?: import('../../../shared/registration').TrackActivity
  board?: Board
  worktrees?: Pick<GitWorktrees, 'details' | 'ticketWorktree'> & Partial<Pick<GitWorktrees, 'onViewsChanged'>>
  /** HEAD für die Auslöser auf Git und der geprüfte Commit eines Tickets (Port `Git`, architecture/134). */
  git: { workflow: Pick<GitWorkflow, 'head'>; review?: Pick<GitReview, 'head'> | undefined }
  files: EnvironmentFiles
  boardConfig: BoardConfig
  workflows: WorkflowProfile
  registry: WindowRegistry
  workflowCipher?: WorkflowCipher | undefined
  workflowActors?: RunActors | undefined
  /**
   * Benannte Entscheidungen der Interaktionsseiten für wartende Zweige (agent-driven-interactions/22), aus dem Behälter
   * der Beiträge; fehlt er, startet kein Workflow mit einem Entscheidungsschritt.
   */
  contributions?: { workflowDecisions(): WorkflowDecisions | undefined } | undefined
  /** Ereignisse der Läufe, Aufgaben und Aktivierungen (architecture/128). */
  events?: Pick<EventSink, 'publish'> | undefined
  /** Der Strom im Hauptprozess und das Journal: Auslöser und Warteknoten hören darauf (architecture/129). */
  feed?: TriggerFeed | undefined
  /** Die Eingreifer der App vor Lauf und Aufgabe (architecture/136). */
  interceptors?: Interceptors | undefined
}

/** Was die Auslöser vom Strom brauchen: jedes Ereignis und das Nachlesen, wie eine Verbindung es sieht. */
export interface TriggerFeed {
  accepts?(event: CoreEvent): boolean
  every(handler: (event: CoreEvent) => void): () => void
  since(cursor: EventId): Promise<JournalPage>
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
  return (await reviewedHead(parts, environment, item)) === input.head
}

/** Der geprüfte Commit im Worktree des Tickets; nichts ohne Lesung. */
async function reviewedHead(parts: Options, environment: AbsolutePath, item: Ticket) {
  const head = await parts.git.review?.head(environment, item)
  return head && 'value' in head ? head.value : undefined
}

export function routeWorkflowRuns(router: AppRouter, parts: Options) {
  const path = environmentPathIn(parts.registry)
  let closed = false
  const monitors = new Map<
    AbsolutePath,
    {
      local: ReturnType<typeof createRunMonitor>
      timer: ReturnType<typeof poll>
      ticks: import('../../ports/disposable').Disposable | undefined
    }
  >()
  const pageOf = (environment: AbsolutePath) =>
    parts.registry.environmentPages().find((item) => item.environment.path === environment)?.page
  /** Das neueste Ereignis, das der Hauptprozess sah: Cursor neuer Aktivierungen und Warteknoten. */
  let latest: EventId | undefined
  /** Je Umgebung die Revision jedes Teils ihrer Ansicht (`workflow-runs.changed`, architecture/135). */
  const revisions = new Map<AbsolutePath, { runs: number; triggers: number }>()
  /** Ein Teil der Ansicht der Umgebung ist anders: seine nächste Revision an jedes ihrer Fenster. */
  function changed(environment: AbsolutePath, part: 'runs' | 'triggers') {
    const current = revisions.get(environment) ?? { runs: 0, triggers: 0 }
    const revision = current[part] + 1
    revisions.set(environment, { ...current, [part]: revision })
    for (const item of parts.registry.environmentPages()) {
      if (item.environment.path === environment) publish(item.page, workflowRuns.changed, { part, revision })
    }
  }
  // Ein Ereignis weckt die Auslöser jeder Umgebung mit Fenster; ein Fenster, das eine Umgebung zeigt, holt nach.
  const listening = parts.feed?.every((event) => {
    latest = event.id
    for (const [environment, { local }] of monitors) {
      const page = pageOf(environment)
      if (!page) continue
      const opened = event.name === 'environment.opened' && asObject(event.payload)['environment'] === environment
      void (opened ? local.open(page) : local.wake(event, page)).catch(() => undefined)
    }
  })
  function monitor(sender: WindowConnection) {
    const environment = path(sender)
    const existing = monitors.get(environment)
    if (existing) return existing.local
    const local = createRunMonitor({
      manualRepeat: (ticket) => parts.board?.state.reviewHistory?.record(environment, ticket, 'repeat'),
      environment,
      events: parts.events,
      interceptors: parts.interceptors,
      triggers: {
        ...projectEvents(environment, parts.files, parts.git.workflow),
        refreshTickets: () => {
          const page = pageOf(environment)
          if (page) parts.board?.watch.refreshWorkflow(page)
        },
        latest: () => latest,
        since: parts.feed?.since,
        accepts: parts.feed?.accepts
      },
      decisions: () => parts.contributions?.workflowDecisions(),
      owns: (page) => !closed && !!page && windowStillIn(parts.registry, page, environment),
      data: parts.workflows,
      library: createWorkflowLibrary(parts.files, environment),
      cipher: parts.workflowCipher,
      prepareWorkspace: parts.workflowActors?.prepareWorkspace,
      executors: parts.workflowActors?.executors ?? [],
      authority: parts.workflowActors?.authority ?? (() => ({ allowed: false, connected: false, level: 'read-only' })),
      // Ohne Lauf meldet der Monitor die Aktivierungen.
      changed: (runId) => changed(environment, runId ? 'runs' : 'triggers')
    })
    const ticks = parts.trackActivity?.(environment, 'workflowTick')
    const timer = poll({
      ms: 5000,
      look: async () => parts.registry.environmentPages().find((item) => item.environment.path === environment)?.page,
      same: () => false,
      async apply(page, live) {
        if (live()) {
          ticks?.notify()
          await local.tick(page)
        }
        return true
      },
      failed: () => {
        /* Beim nächsten Poll bleibt der letzte dauerhafte Prüfpunkt maßgeblich. */
      }
    })
    monitors.set(environment, { local, timer, ticks })
    // Das erste Fenster seit dem Start der App: nachlesen und einmal vergleichen.
    void local.open(sender).catch(() => undefined)
    return local
  }
  function live(root: AbsolutePath, sender: WindowConnection) {
    return !closed && windowStillIn(parts.registry, sender, root)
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
    head: (root, item) => reviewedHead(parts, root, item),
    start: (root, page, input) => repeat(root, page, input, true),
    // Die Prüfläufe stehen in derselben Liste wie die Läufe.
    changed: (root) => changed(root, 'runs')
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
      const local = monitors.get(root)?.local ?? (owner && live(root, owner) ? monitor(owner) : undefined)
      await local?.ready
      return checks.busy(root, ticket) || runningInJournal(parts.workflows, root, ticket)
    },
    dispose() {
      closed = true
      listening?.()
      watch?.dispose()
      trees?.dispose()
      for (const { timer, ticks } of monitors.values()) {
        timer.close()
        ticks?.dispose()
      }
      monitors.clear()
      routes.dispose()
    }
  }
}
