import type { RegistrationSource, TrackActivity } from '../../../shared/registration'
import { observeTicketFacts } from '../../page/ecs-events'
import type { EventsApi } from '../../../shared/contract/events/subscribe'
import type { AbsolutePath } from '../../../shared/brands'
import { projectMap } from '../../../shared/contract/project-map'
import { projectGraph } from '../../../shared/project-graph'
import { messages } from '../../../shared/i18n/current'
import { projectPullRequests, type PrParts } from '../../pull-requests'
import { readFeaturePlans, readProjectIdeas, workflowConfigOf, type Board } from '../../workflow'
import type { Sessions, NativeSessions } from '../../sessions'
import type { Autopilot } from '../../autopilot'
import type { CostProfile } from '../../ports/cost-profile'
import type { BoardConfig } from '../../ports/board-config'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Connection } from '../../ports/connection'
import type { Disposable } from '../../ports/disposable'
import { WindowPart, type ScopeOf } from '../../page/connection-scope'
import { publish } from '../../page/publish'
import type { LocalEvents } from '../../page/local-events'
import type { AppRouter } from '../sender'
import type { Git } from '../../ports/git'

type Parts = Pick<PrParts, 'files' | 'git'> & {
  trackActivity?: TrackActivity
  board: Pick<Board, 'read'> & { watch: Pick<Board['watch'], 'onSnapshot'> }
  boardConfig: BoardConfig
  costProfile: Pick<CostProfile, 'readBook'>
  list: Pick<Sessions, 'environmentList' | 'onListed'>
  nativeSessions: Pick<NativeSessions, 'overview'>
  worktrees: Pick<Git['worktrees'], 'viewsOf' | 'onViewsChanged'>
  autopilot: Pick<Autopilot, 'stateOf'>
  localEvents?: Pick<LocalEvents, 'every' | 'on'>
  since: EventsApi['since']
  registry: Pick<WindowRegistry, 'environmentOf'>
  scopes: { scopeOf: ScopeOf }
}

type Running = (id: string) => boolean
async function read(parts: Parts, running: Running, root: AbsolutePath, days: number) {
  const config = await workflowConfigOf(parts, root)
  // Keine Einzelabfragen je Session. PR-Liste und Kostenbuch werden nur lokal gelesen.
  const [board, ideas, items] = await Promise.all([
    parts.board.read(root, config.root),
    readProjectIdeas(parts.files, root, config.root),
    running('pull-requests') ? projectPullRequests(parts.files, root, parts.git).catch(() => []) : []
  ])
  const terminal = await parts.list.environmentList(root)
  const native = parts.nativeSessions.overview.list(root)
  const book = parts.costProfile.readBook(root)
  return projectGraph({
    board,
    config,
    ideas: ideas.ideas,
    sessions: [...(terminal.unavailable ? [] : terminal.sessions), ...(native.unavailable ? [] : native.sessions)],
    worktrees: parts.worktrees.viewsOf(root),
    runs: parts.autopilot.stateOf(root).runs,
    prs: running('pull-requests') ? { items, syncedAt: null } : undefined,
    days,
    now: Date.now(),
    unassigned: messages().costs.groups.noTicket,
    forkOf: (id) => (book.ok ? book.value.content.sessions[id]?.main?.usage.forkOf : undefined)
  })
}

const unavailable = { reason: 'unavailable' } as const
const absent = { reason: 'no-environment' } as const
/** Die Pläne eines Features mit Kennungen, bei jeder Auswahl neu gelesen. */
async function plansOf(parts: Parts, page: Connection, id: string) {
  const root = parts.registry.environmentOf(page)?.path
  if (!root) return absent
  const config = await workflowConfigOf(parts, root)
  const board = await parts.board.read(root, config.root)
  const feature = board.features.find((item) => item.id === id)
  return feature ? readFeaturePlans(parts.files, root, feature.path, board.tickets) : { plans: [] }
}

function view(parts: Parts, page: Connection, plugins: Running) {
  const current = () => parts.registry.environmentOf(page)?.path
  const listeners: Disposable[] = []
  let generation = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let scheduled: ReturnType<TrackActivity> | undefined
  function dispose() {
    generation++
    clearTimeout(timer)
    scheduled?.dispose()
    scheduled = undefined
    timer = undefined
    for (const item of listeners.splice(0)) item.dispose()
  }
  async function show(days: number) {
    dispose()
    const root = current()
    if (!root) return absent
    const epoch = generation
    const live = () => generation === epoch && !page.isClosed() && current() === root
    let running = false
    let pending = false
    function refresh(environment: string) {
      if (root !== environment || !live()) return
      pending = true
      if (!timer && !running) {
        scheduled = parts.trackActivity?.(environment, 'projectRefresh')
        timer = setTimeout(() => {
          scheduled?.notify()
          scheduled?.dispose()
          scheduled = undefined
          timer = undefined
          void load(true)
        }, 50)
      }
    }
    async function load(update: boolean) {
      if (!root || !live()) return absent
      running = true
      pending = false
      try {
        const snapshot = await read(parts, plugins, root, days)
        if (!live()) return absent
        if (update) publish(page, projectMap.snapshot, snapshot)
        return snapshot
      } catch {
        return unavailable
      } finally {
        running = false
        if (pending) refresh(root)
      }
    }
    const observe = (source: RegistrationSource) => {
      const registration = parts.trackActivity?.(root, source)
      if (registration) listeners.push(registration)
      return (environment: string) => {
        if (environment !== root || !live()) return
        registration?.notify()
        refresh(environment)
      }
    }
    listeners.push(
      parts.list.onListed(observe('sessionList')),
      parts.nativeSessions.overview.onChanged(observe('nativeSessions')),
      parts.board.watch.onSnapshot(observe('boardSnapshot')),
      parts.worktrees.onViewsChanged(observe('worktreeViews'))
    )
    if (parts.localEvents) {
      const created = observe('ticketCreated')
      listeners.push(
        observeTicketFacts({ on: parts.localEvents.on, since: parts.since }, root, live, () => created(root))
      )
      const changed = observe('projectChanges')
      const stop = parts.localEvents.every(({ name, payload }) => {
        if (name === 'ticket.created') return
        if (!/^(ticket|files|worktree|session|autopilot|pull-request|extension)\./.test(name)) return
        if (
          payload &&
          typeof payload === 'object' &&
          'environment' in payload &&
          payload.environment &&
          payload.environment !== root
        )
          return
        changed(root)
      })
      listeners.push({ dispose: stop })
    }
    return load(false)
  }
  return { dispose, show }
}

export function routeProjectMap(router: AppRouter, parts: Parts, running: Running) {
  const views = new WindowPart<ReturnType<typeof view>>()
  const routes = router.area(projectMap, {
    show: ({ days }, page) => {
      const scope = parts.scopes.scopeOf(page)
      if (!scope.alive || !views.alive) return absent
      return views.of(scope, () => view(parts, page, running)).show(days)
    },
    plans: ({ feature }, page) => plansOf(parts, page, feature).catch(() => unavailable),
    hide: (_, page) => views.find(parts.scopes.scopeOf(page))?.dispose()
  })
  return {
    dispose() {
      views.dispose()
      routes.dispose()
    }
  }
}
