/**
 * Die Workflow-Läufe je Umgebung (Port `ports/workflow-runs.ts`, workflow-board/77). Der Dienst einer Umgebung hält ihren
 * Laufmonitor, den Takt und die Revisionen; er entsteht mit ihr und endet mit ihr, gleich ob ein Fenster sie zeigt. Was
 * alle Umgebungen teilen, steht hier darüber: der Strom der Ereignisse, die Fastlane des Rechners (workflows/88) und die
 * vorgemerkten Prüfläufe.
 *
 * Gebaut wird er mit den Routen (`ipc/routes/all.ts`), weil Ausführer, Eingreifer und der Katalog der Ereignisse erst dort
 * vollständig sind; dem Auflöser gibt ihn `connectWorkflowRuns`.
 */
import { isOwner } from '../../../shared/agent-api/caller'
import type { AbsolutePath, EventId } from '../../../shared/brands'
import { workflowRuns } from '../../../shared/contract/workflow-runs'
import { poll } from '../../../shared/util/follow'
import { asObject } from '../../../shared/util/as-object'
import type { WorkflowSnapshot } from '../../../shared/workflow/model'
import type { RepeatInput } from '../../../shared/workflow/repeat-check'
import { publish } from '../../page/publish'
import { createStateSource, type StateSource } from '../../page/state-source'
import type { Disposable } from '../../ports/disposable'
import type { SharedService } from '../../ports/environment-services'
import type { RunsChange, WorkflowRuns } from '../../ports/workflow-runs'
import { createFastlane, createWorkflowLibrary, runningInJournal } from '../../workflows'
import { createBackgroundChecks } from '../background-checks'
import { workflowConfigOf } from '../follow'
import { askingFor, createGrantRequests } from '../requests'
import { createRunFeeds } from './feeds'
import { olderSeen } from './older'
import { librarySeenBy, viewsSeenBy } from './library-seen'
import { laneSeat, runMonitor, type RunMonitor, type RunSurroundings } from './monitor'
import { currentReview, reviewedHead } from './review'
import { worktreesOf, type RunParts } from './run-parts'
import { judging } from './judge'

export type { RunActors, RunParts, TriggerFeed } from './run-parts'

/** So oft sehen Zeitpläne, Fristen und Wartendes nach. */
const TICK_MS = 5_000

/** Der laufende Dienst einer Umgebung. */
interface Running extends Disposable {
  readonly monitor: RunMonitor
  /** Holt einmal nach, was vor dem Öffnen geschah; `false`: noch nicht, die Umgebung ist zu oder ihr Fenster lädt. */
  begin(): boolean
  announce(part: RunsChange['part']): void
}

export function createEnvironmentRuns(parts: RunParts) {
  const { registry, board, feed, log = { error: () => undefined } } = parts
  const live = new Map<AbsolutePath, Running>()
  /**
   * Monitore geschlossener Umgebungen, bei denen noch ein Auftrag unterwegs ist oder ein Aufruf wartet: Er arbeitet zu
   * Ende, und öffnet die Umgebung vorher wieder, führt derselbe Monitor sein Ergebnis weiter. Ein neuer hielte ihn für
   * unterbrochen.
   */
  const finishing = new Map<AbsolutePath, RunMonitor>()
  const fastlane = createFastlane(parts.workflows)
  const seats = new Map<AbsolutePath, ReturnType<typeof laneSeat>>()
  const ticked = createStateSource<[]>()
  let latest: EventId | undefined
  let closed = false

  const surroundings: RunSurroundings = {
    isOpen: (environment) => !closed && parts.opener.openEnvironments().includes(environment),
    windowOf(environment) {
      const pages = registry
        .environmentPages()
        .flatMap((item) => (item.environment.path === environment && !item.page.isClosed() ? [item.page] : []))
      return pages.find((page) => !page.isLoading()) ?? pages[0]
    },
    latest: () => latest,
    awaiting: new Set(),
    changed: (environment, part) => live.get(environment)?.announce(part)
  }
  const { isOpen, windowOf } = surroundings

  const checks = createBackgroundChecks({
    original: (root, ticket) => board?.state.assignments?.read(root, ticket),
    head: (root, item) => reviewedHead(parts, root, item),
    start: (root, input) => repeat(root, input, true),
    // Die Prüfläufe stehen in derselben Liste wie die Läufe.
    changed: (root) => surroundings.changed(root, 'runs')
  })

  async function repeat(root: AbsolutePath, input: RepeatInput, automatic = false) {
    const monitor = live.get(root)?.monitor
    if (!monitor || !isOpen(root)) return { reason: 'changed' as const }
    return monitor.repeat(input, async () => (await currentReview(parts, root, input)) && isOpen(root), automatic)
  }

  /** Ein Stand des Boards: Was neu in der Prüfspalte steht, bekommt seinen Prüflauf. */
  function boardSeen(root: AbsolutePath, snapshot: WorkflowSnapshot): void {
    if (!board || snapshot.problem || !isOpen(root)) return
    void board.state
      .serially('background-checks:' + root, async () => {
        const config = await workflowConfigOf(parts, root)
        if (config.root !== snapshot.root || !isOpen(root)) return
        void checks.observe(root, snapshot.tickets, config).catch(() => undefined)
      })
      .catch(() => undefined)
  }

  function seatOf(environment: AbsolutePath) {
    const seat = seats.get(environment) ?? laneSeat(parts, fastlane, surroundings, environment)
    seats.set(environment, seat)
    return seat
  }

  /** Der Monitor eines Dienstes: der, der hier noch einen Auftrag zu Ende führt, sonst ein neuer. */
  function monitorOf(environment: AbsolutePath, seat: ReturnType<typeof laneSeat>): RunMonitor {
    const kept = finishing.get(environment)
    if (!kept) return runMonitor(parts, seat, surroundings, environment)
    finishing.delete(environment)
    kept.reopen()
    seat.attach(kept.controls)
    return kept
  }

  function run(environment: AbsolutePath, changes: StateSource<[RunsChange]>): Running {
    const seat = seatOf(environment)
    const monitor = monitorOf(environment, seat)
    const revisions = { runs: 0, triggers: 0, requests: 0 }
    const ticks = parts.trackActivity?.(environment, 'workflowTick')
    let begun = false

    function begin(): boolean {
      if (begun || !isOpen(environment)) return begun
      // An einem ladenden Fenster hielte jeder Auftrag gleich wieder an; seine erste Frage oder der Takt holt nach.
      if (windowOf(environment)?.isLoading()) return false
      begun = true
      void monitor.open().catch(() => undefined)
      return true
    }
    const timer = poll({
      ms: TICK_MS,
      look: async () => (begin() && isOpen(environment) ? environment : undefined),
      same: () => false,
      async apply(_, alive) {
        if (!alive()) return true
        ticks?.notify()
        await monitor.tick()
        await parts.workflowActors?.releaseWorkspaces?.(environment, () => {
          const listed = monitor.list()
          return 'reason' in listed ? [] : listed.items.map(({ run }) => run)
        })
        ticked.emit()
        return true
      },
      failed: () => {
        /* Beim nächsten Poll bleibt der letzte dauerhafte Prüfpunkt maßgeblich. */
      }
    })
    return {
      monitor,
      begin,
      announce(part) {
        const change = { part, revision: (revisions[part] += 1) }
        for (const item of registry.environmentPages())
          if (item.environment.path === environment) publish(item.page, workflowRuns.changed, change)
        changes.emit(change)
      },
      dispose() {
        timer.close()
        ticks?.dispose()
        seat.detach()
        finishing.set(environment, monitor)
        monitor.close(() => void (finishing.get(environment) === monitor && finishing.delete(environment)))
      }
    }
  }

  /** Die Arbeit aller offenen Umgebungen für den Stapel (workflows/90); `onTick`: Er kann jetzt anders sein. */
  const stack = {
    overview: () => fastlane.overview(),
    onTick: ticked.on
  }

  /** Der Dienst einer Umgebung; der Auflöser hält je Umgebung einen. */
  function create(environment: AbsolutePath): SharedService<WorkflowRuns> {
    const changes = createStateSource<[RunsChange]>()
    const running = run(environment, changes)
    const { monitor } = running
    live.set(environment, running)
    const { files, workflows: data, workflowCipher: cipher, contributions } = parts
    const worktrees = worktreesOf(parts, environment)
    const { grant, requests } = createGrantRequests({
      ...{ environment, data, files, cipher, preview: monitor.preview, grant: monitor.grant },
      library: createWorkflowLibrary(files, environment, contributions?.workflowDefinitions, worktrees),
      sourcesOf: contributions?.workflowSources,
      worktrees,
      changed: () => running.announce('requests')
    })
    const shared = {
      isOpen: () => isOpen(environment),
      worktrees,
      async list(): ReturnType<WorkflowRuns['list']> {
        await monitor.ready
        const result = monitor.list()
        const background = checks.status(environment)
        return 'items' in result && background.length ? { ...result, background } : result
      },
      agents: () => parts.workflowActors?.agents?.(environment) ?? [],
      grant,
      start: monitor.start,
      repeat: (input: RepeatInput) => repeat(environment, input),
      testService: monitor.testService,
      revoke: async (file: string) => monitor.revoke(file),
      saveSecret: monitor.saveSecret,
      triggers: async () => monitor.triggers.status(),
      activate: monitor.triggers.activate,
      deactivate: monitor.triggers.deactivate,
      catchUp: monitor.triggers.catchUp,
      watch: changes.on
    }
    const feeds = createRunFeeds({
      ...{ ...shared, ...stack, registry, environment, log },
      archived: monitor.archived.one
    })
    return {
      for(caller) {
        running.begin()
        const seen = viewsSeenBy(parts.files, caller, environment)
        const library = librarySeenBy(parts, caller, environment, { ...monitor, repeat: shared.repeat })
        return {
          ...shared,
          requests: askingFor(requests, library),
          control: (input) => monitor.control(input, isOwner(caller)),
          ...library,
          readRuns: (run) => feeds.readRuns(seen, run),
          judge: judging(caller, (run) => feeds.readRuns(seen, run), monitor.control),
          readOlder: olderSeen(monitor, seen),
          readTriggers: () => feeds.readTriggers(seen),
          followRuns: (run) => feeds.runs(seen, run),
          followTriggers: () => feeds.triggers(seen),
          followStack: () => feeds.stack(isOwner(caller))
        }
      },
      dispose() {
        if (live.get(environment) === running) live.delete(environment)
        feeds.dispose()
        running.dispose()
      }
    }
  }

  // Ein Ereignis weckt die Auslöser jeder offenen Umgebung; ein Fenster, das eine Umgebung öffnet, holt nach.
  const listening = feed?.every((event) => {
    latest = event.id
    for (const [environment, running] of live) {
      // Wer noch nicht nachgelesen hat, findet das Ereignis dabei im Journal.
      if (!isOpen(environment) || !running.begin()) continue
      const { monitor } = running
      const opened = event.name === 'environment.opened' && asObject(event.payload)['environment'] === environment
      void (opened ? monitor.open() : monitor.wake(event)).catch(() => undefined)
    }
  })
  const relisted = parts.list?.onListed((environment) => {
    const monitor = isOpen(environment) ? live.get(environment)?.monitor : undefined
    void monitor?.listed().catch(() => undefined)
  })
  const boards = board?.watch?.onSnapshot?.(boardSeen)
  const trees = parts.worktrees?.onViewsChanged?.((root) => {
    const environment = parts.opener.openEnvironments().find((open) => open === root)
    if (environment && !closed) void checks.retry(environment).catch(() => undefined)
  })

  return {
    create,
    /** Aufträge unterwegs je Umgebung, ohne Ordner im ganzen Kern. Auslaufende Monitore zählen mit (E263). */
    jobs(root?: AbsolutePath): number {
      if (root !== undefined) return (live.get(root)?.monitor ?? finishing.get(root))?.jobs() ?? 0
      const monitors = [...[...live.values()].map(({ monitor }) => monitor), ...finishing.values()]
      return monitors.reduce((sum, monitor) => sum + monitor.jobs(), 0)
    },
    /**
     * Ob ein Prüflauf die Abnahme des Tickets sperrt. In einer offenen Umgebung hat ihr Monitor unterbrochene Läufe schon
     * wiederhergestellt, auch nach einem Neustart und ohne Fenster; entscheidend ist danach allein das Laufjournal.
     */
    async reviewBusy(root: AbsolutePath, ticket: string): Promise<boolean> {
      if (checks.busy(root, ticket)) return true
      await live.get(root)?.monitor.ready
      return checks.busy(root, ticket) || runningInJournal(parts.workflows, root, ticket)
    },
    dispose() {
      closed = true
      listening?.()
      relisted?.dispose()
      boards?.dispose()
      trees?.dispose()
    }
  }
}

/** Die Läufe aller Umgebungen eines Zusammenbaus. */
export type EnvironmentRuns = ReturnType<typeof createEnvironmentRuns>
