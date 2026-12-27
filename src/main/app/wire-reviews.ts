import type { BoardConfig } from '../ports/board-config'
import type { GitReview, GitWorkflow, GitWorktrees } from '../ports/git'
import type { NativeSessions } from '../sessions'
import type { AppParts } from './app-parts'
import type { ScopeOf } from '../page/connection-scope'
import { createAssignments, createBoard, workflowConfigOf, type Board } from '../workflow'
import type { EventSink } from '../ports/event-sink'
import type { ReviewProfile } from '../ports/review-profile'
import type { WindowRegistry } from '../ports/window-registry'
import type { Logger } from '../ports/logger'
import type { EnvironmentFiles } from '../ports/environment-files'
import { createAutomaticReview, reviewMaterial } from '../independent-review'
import type { AbsolutePath } from '../../shared/brands'
import { providerId } from '../../shared/sessions/native-values'
import * as v from 'valibot'
import { entry } from '../../shared/contract/values'

const claude = v.parse(providerId, 'claude')

/** Die installierte CLI-Version, nur mit Freigabe zum Nachsehen (wie „Laufzeit prüfen“ in den Einstellungen). */
export function cliVersionOf(sessions: NativeSessions) {
  return async (root: AbsolutePath) => {
    // Die Version hängt an keinem Konto, darum zählt die Kontoauswahl des Projekts nicht (mehrere-konten/18).
    if (!sessions.canProbe(root, claude, { existing: true })) return undefined
    const report = await sessions.providerFor(claude)?.inspectRuntime?.()
    return report?.version ?? undefined
  }
}

/** So lange gilt ein erfragtes Konto; jede Anzeige des Prüfstands fragt danach. */
const ACCOUNT_CACHE_MS = 30_000

/** Das heutige Konto von Claude für die unabhängige Review, nur mit Freigabe zum Nachsehen (77.3). */
export function accountOf(
  sessions: NativeSessions,
  /** Das Standardkonto des Ordners (mehrere-konten/08): In ihm läuft die Review. */
  reviewer: (root: AbsolutePath) => string | undefined,
  now = Date.now
) {
  const cached = new Map<string, { at: number; account: Promise<string | undefined> }>()
  return (root: AbsolutePath): Promise<string | undefined> => {
    const instance = v.safeParse(providerId, reviewer(root))
    if (!instance.success || !sessions.canProbe(root, instance.output)) return Promise.resolve(undefined)
    const known = cached.get(instance.output)
    if (known && now() - known.at <= ACCOUNT_CACHE_MS) return known.account
    const asked = sessions.providerFor(instance.output)?.connection()
    const account = (asked ?? Promise.resolve(undefined)).then(
      (connection) => (connection?.state === 'ready' ? connection.accountId : undefined),
      () => undefined
    )
    cached.set(instance.output, { at: now(), account })
    return account
  }
}

interface Parts {
  board: Board
  boardConfig: BoardConfig
  reviewProfile: ReviewProfile
  files: EnvironmentFiles
  registry: WindowRegistry
  /** Die eigene Lesung des Worktrees für das Material der Review (Port `Git`, architecture/134). */
  git: { review: Pick<GitReview, 'read'>; worktrees: Pick<GitWorktrees, 'ticketWorktree' | 'onViewsChanged'> }
  nativeSessions: NativeSessions
  /** Das Konto, in dem die Review eines Ordners läuft: sein Standardkonto (mehrere-konten/08). */
  reviewer: (root: AbsolutePath) => string | undefined
  /** Der Sink: Ein neuer Stand eines Reviews ist `ticket.review-changed` (architecture/135). */
  events: Pick<EventSink, 'publish'>
  log: Logger
}

/** Das Board und das Gedächtnis des vereinbarten Auftrags lesen dieselben Dateien. */
export function createReviewBoard(
  { files, watcher }: Pick<AppParts, 'files' | 'watcher'>,
  {
    reviewProfile,
    boardConfig,
    scopeOf,
    log
  }: Pick<Parts, 'reviewProfile' | 'boardConfig' | 'log'> & { scopeOf: ScopeOf },
  /** Der Port `Git` entsteht nach dem Board; es fragt Worktrees und HEAD erst beim Lesen (architecture/134). */
  git: () => { worktrees: Pick<GitWorktrees, 'viewsOf'>; workflow: Pick<GitWorkflow, 'head'> }
): Board {
  return createBoard({
    reviewProfile,
    boardConfig,
    files,
    watcher,
    scopeOf,
    log,
    worktreesOf: (path) => git().worktrees.viewsOf(path),
    assignments: createAssignments(files, reviewProfile, { head: (repo) => git().workflow.head(repo) })
  })
}

export function wireReviews(parts: Parts) {
  const { board, git, reviewProfile, nativeSessions, registry, events, log, reviewer } = parts
  const { worktrees } = git
  const service = createAutomaticReview({
    reviewProfile,
    review: nativeSessions.review,
    cliVersion: cliVersionOf(nativeSessions),
    account: accountOf(nativeSessions, reviewer),
    provider: reviewer,
    finding: (root, path) => board.state.reviewHistory?.record(root, path, 'finding'),
    async material(root, item) {
      const original = board.state.assignments?.read(root, item.path)
      if (!original) return
      const path = item.worktree ?? (await worktrees.ticketWorktree(root, item.path))
      if (typeof path !== 'string') return
      return reviewMaterial(root, { ...item, worktree: path }, original, { reviewRead: git.review.read })
    },
    notify(root, path) {
      // Leer heißt: jedes Ticket der Umgebung, etwa nach dem Schalter.
      const ticket = v.safeParse(entry, path)
      events.publish('ticket.review-changed', {
        environment: root,
        ...(path && ticket.success && { ticket: ticket.output })
      })
    }
  })
  const boardWatch = board.watch.onSnapshot((root, page, snapshot) => {
    if (snapshot.problem) return
    void board.state
      .serially('review:' + root, async () => {
        const config = await workflowConfigOf(parts, root)
        if (config.root !== snapshot.root || registry.environmentOf(page)?.path !== root) return
        // Das Warten auf ein Urteil darf neuere Ticketfassungen nicht zurückhalten.
        void service.observe(root, snapshot.tickets, config).catch((error) => log.error('Review beobachten', error))
      })
      .catch((error) => log.error('Review-Konfiguration lesen', error))
  })
  const trees = worktrees.onViewsChanged((path) => {
    for (const { environment } of registry.environmentPages()) {
      if (environment.path === path) {
        service.recheck(environment.path)
        break
      }
    }
  })
  return {
    ...service,
    dispose() {
      boardWatch.dispose()
      trees.dispose()
      service.dispose()
    }
  }
}
