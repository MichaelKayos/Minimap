import { workflow } from '../../shared/contract/workflow'
import type { Worktrees } from '../git'
import type { NativeSessions } from '../sessions'
import type { AppParts } from './app-parts'
import type { ScopeOf } from '../page/connection-scope'
import { createAssignments, createBoard, workflowConfigOf, type Board } from '../workflow'
import { publish } from '../page/publish'
import type { AppData } from '../ports/app-data'
import type { WindowRegistry } from '../ports/window-registry'
import type { Logger } from '../ports/logger'
import type { EnvironmentFiles } from '../ports/environment-files'
import { createAutomaticReview, reviewMaterial } from '../independent-review'
import type { AbsolutePath } from '../../shared/brands'
import { providerId } from '../../shared/sessions/native-values'
import * as v from 'valibot'

const claude = v.parse(providerId, 'claude')

/** Die installierte CLI-Version, nur mit Freigabe zum Nachsehen (wie „Laufzeit prüfen“ in den Einstellungen). */
export function cliVersionOf(sessions: NativeSessions) {
  return async (root: AbsolutePath) => {
    if (!sessions.canProbe(root, claude)) return undefined
    const report = await sessions.providerFor(claude)?.inspectRuntime?.()
    return report?.version ?? undefined
  }
}

/** So lange gilt ein erfragtes Konto; jede Anzeige des Prüfstands fragt danach. */
const ACCOUNT_CACHE_MS = 30_000

/** Das heutige Konto von Claude für die unabhängige Review, nur mit Freigabe zum Nachsehen (77.3). */
export function accountOf(sessions: NativeSessions, now = Date.now) {
  let known: { at: number; account: Promise<string | undefined> } | undefined
  return (root: AbsolutePath): Promise<string | undefined> => {
    if (!sessions.canProbe(root, claude)) return Promise.resolve(undefined)
    if (known && now() - known.at <= ACCOUNT_CACHE_MS) return known.account
    const asked = sessions.providerFor(claude)?.connection()
    const account = (asked ?? Promise.resolve(undefined)).then(
      (connection) => (connection?.state === 'ready' ? connection.accountId : undefined),
      () => undefined
    )
    known = { at: now(), account }
    return account
  }
}

interface Parts {
  board: Board
  appData: AppData
  files: EnvironmentFiles
  registry: WindowRegistry
  worktrees: Worktrees
  nativeSessions: NativeSessions
  log: Logger
}

/** Das Board und das Gedächtnis des vereinbarten Auftrags lesen dieselben Dateien. */
export function createReviewBoard(
  { files, watcher, gitCli }: Pick<AppParts, 'files' | 'watcher' | 'gitCli'>,
  { appData, scopeOf, log }: Pick<Parts, 'appData' | 'log'> & { scopeOf: ScopeOf },
  worktreesOf: Worktrees['viewsOf']
): Board {
  return createBoard({
    appData,
    files,
    watcher,
    scopeOf,
    log,
    worktreesOf,
    assignments: createAssignments(files, appData, gitCli)
  })
}

export function wireReviews(parts: Parts) {
  const { board, worktrees, appData, nativeSessions, registry, log } = parts
  const service = createAutomaticReview({
    appData,
    review: nativeSessions.review,
    cliVersion: cliVersionOf(nativeSessions),
    account: accountOf(nativeSessions),
    finding: (root, path) => board.state.reviewHistory?.record(root, path, 'finding'),
    async material(root, item) {
      const original = board.state.assignments?.read(root, item.path)
      if (!original) return
      const path = item.worktree ?? (await worktrees.ticketWorktree(root, item.path))
      if (typeof path !== 'string') return
      return reviewMaterial(root, { ...item, worktree: path }, original, worktrees)
    },
    notify(root, path) {
      for (const { page, environment } of registry.environmentPages()) {
        if (environment.path === root) publish(page, workflow.independentReviewChanged, path)
      }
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
