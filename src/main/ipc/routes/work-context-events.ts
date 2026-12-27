import type { BoardConfig } from '../../ports/board-config'
/**
 * Anfragen und Mithören der technischen Ereignisse (M15, Ticket 62). Die Route meldet die Erfassung
 * bei den nativen Sessions an: Jedes angenommene Ereignis und jeder Commit aus Minimaps Git-Aktion
 * geht an die Arbeitsstände, ohne dass die Session darauf wartet. Nach einem neuen Fakt erfahren alle
 * Umgebungs-Fenster es; hat sich der Inhalt geändert, auch die neue Revision. Ein Fenster handelt als
 * Nutzer; den Ordner bestimmt der Hauptprozess.
 *
 * Ticketstatus, Blocker und Featureabschluss kommen aus dem Board: „Arbeitsstand aktualisieren“ liest
 * seinen Stand wie die Fenster, und jeder neue Stand eines Fensters geht an die Erfassung. Ohne Board
 * (Tests, Teil-Zusammenbau) bleibt es bei den Ereignissen der Sessions und dem Commit an `HEAD`.
 */
import type { AbsolutePath } from '../../../shared/brands'
import type { ReviewProfile } from '../../ports/review-profile'
import type { EnvironmentFiles } from '../../ports/environment-files'
import { workflowConfigOf, type Board } from '../../workflow'
import type { BoardFacts } from '../../work-contexts'
import { workContextEvents as entries } from '../../../shared/contract/work-context-events'
import { workContexts } from '../../../shared/contract/work-contexts'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import { publish } from '../../page/publish'
import type { NativeObserver } from '../../sessions'
import type { WorkContexts } from '../../work-contexts'
import type { AppRouter } from '../sender'
import { windowEnvironment } from './work-contexts'

interface ObservedSessions {
  observe(observer: NativeObserver): Disposable
}

/** Der Stand des Boards einer Umgebung und seine Änderungen, wie die Fenster sie bekommen. */
export interface BoardFeed {
  snapshot(environment: AbsolutePath): Promise<BoardFacts | undefined>
  onSnapshot(listener: (environment: AbsolutePath, board: BoardFacts) => void): Disposable
}

/** Das Board des Zusammenbaus als Quelle; die Konfiguration der Umgebung nennt den Basisordner. */
export function boardFeed(parts: {
  board?: Pick<Board, 'read' | 'watch'> | undefined
  boardConfig: BoardConfig
  reviewProfile: ReviewProfile
  files: EnvironmentFiles
}): BoardFeed | undefined {
  const { board } = parts
  if (!board) return undefined
  return {
    snapshot: async (environment) => board.read(environment, (await workflowConfigOf(parts, environment)).root),
    onSnapshot: (listener) => board.watch.onSnapshot((environment, _page, snapshot) => listener(environment, snapshot))
  }
}

type EventContexts = Pick<
  WorkContexts,
  'observe' | 'onFacts' | 'facts' | 'refresh' | 'boardChanged' | 'settleHeld' | 'answerClosing'
>

export function routeWorkContextEvents(
  router: AppRouter,
  contexts: EventContexts,
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>,
  sessions: ObservedSessions,
  board?: BoardFeed
): Disposable {
  const inWindow = windowEnvironment(registry)
  const observing = sessions.observe((entry, happening) => contexts.observe(entry, happening))
  const following = board?.onSnapshot((environment, snapshot) => contexts.boardChanged(environment, snapshot))
  /** Ein unlesbares Board lässt die übrigen Fakten bestehen. */
  const boardOf = (environment: AbsolutePath) => board?.snapshot(environment).catch(() => undefined)
  const announcing = contexts.onFacts(({ id, revision }) => {
    for (const { page } of registry.environmentPages()) {
      publish(page, entries.changed, { id, at: Date.now() })
      if (revision) publish(page, workContexts.changed, { id, revision })
    }
  })
  /** Fortsetzen und Abschließen ändern den Zustand: Listen und Editoren lesen ihn neu. */
  function lifecycleChanged<T extends object>(id: string, reply: T) {
    if ('value' in reply)
      for (const { page } of registry.environmentPages())
        publish(page, workContexts.lifecycleChanged, { id, at: Date.now() })
    return reply
  }
  const route = router.area(entries, {
    facts: ({ id }, sender) => inWindow(sender, (environment) => contexts.facts(environment, id)),
    refresh: ({ id }, sender) =>
      inWindow(sender, async (environment) => contexts.refresh(environment, id, await boardOf(environment))),
    settleHeld: ({ id, decision }, sender) =>
      inWindow(sender, async (environment) =>
        lifecycleChanged(id, await contexts.settleHeld(environment, id, decision))
      ),
    answerClosing: ({ id, cause, decision }, sender) =>
      inWindow(sender, async (environment) =>
        lifecycleChanged(id, await contexts.answerClosing(environment, id, cause, decision))
      )
  })
  return {
    dispose() {
      observing.dispose()
      following?.dispose()
      announcing.dispose()
      route.dispose()
    }
  }
}
