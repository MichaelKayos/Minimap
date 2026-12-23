/**
 * Anfragen der Wissensquellen (M15, Ticket 63). Es zählt nur der Ordner des Fensters; seine Session
 * nennt die Oberfläche, ihre Identität liest der Hauptprozess aus der nativen Bindung. Verknüpfen und
 * Bestätigen gehen nur für eine Session dieses Ordners; eine unbekannte bleibt gesperrt. Nach einer
 * bestätigten Änderung erfahren alle Umgebungs-Fenster davon, nach einer geänderten Freigabe auch die
 * Rechteansicht der Quelle.
 */
import type { AbsolutePath } from '../../../shared/brands'
import { workContextSources as entries } from '../../../shared/contract/work-context-sources'
import { workContexts } from '../../../shared/contract/work-contexts'
import type { WorkContextAccess } from '../../../shared/work-contexts/model'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import type { WorkContexts } from '../../work-contexts'
import { publish } from '../../page/publish'
import type { AppRouter } from '../sender'
import { sessionBinding, windowEnvironment, type SessionBindings } from './work-contexts'

const unclear = { reason: 'denied', cause: 'unclear-identity' } as const

export function routeWorkContextSources(
  router: AppRouter,
  contexts: WorkContexts,
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>,
  sessions: SessionBindings
): Disposable {
  const inWindow = windowEnvironment(registry)
  const bindingOf = (root: AbsolutePath, session: string) => sessionBinding(sessions, root, session)
  /** Meldet eine bestätigte Änderung; mit `grants` auch an die Rechteansicht der Quelle. */
  function changed<T>(session: string, contextId: string, grants: boolean, reply: WorkContextAccess<T>) {
    if (!('value' in reply)) return reply
    for (const { page } of registry.environmentPages()) {
      publish(page, entries.changed, { session, at: Date.now() })
      if (grants) publish(page, workContexts.accessChanged, { id: contextId, at: Date.now() })
    }
    return reply
  }
  return router.area(entries, {
    list: ({ session }, sender) => inWindow(sender, (environment) => contexts.sources(environment, session)),
    preview: ({ session, contextId }, sender) =>
      inWindow(sender, (environment) => contexts.sourcePreview(environment, session, contextId)),
    link: ({ session, contextId }, sender) =>
      inWindow(sender, async (environment) => {
        if (!bindingOf(environment, session)) return unclear
        return changed(session, contextId, false, await contexts.linkSource(environment, session, contextId))
      }),
    choose: ({ session, contextId, choice }, sender) =>
      inWindow(sender, async (environment) =>
        changed(session, contextId, false, await contexts.chooseSource(environment, session, contextId, choice))
      ),
    unlink: ({ session, contextId }, sender) =>
      inWindow(sender, async (environment) =>
        changed(session, contextId, true, await contexts.unlinkSource(environment, session, contextId))
      ),
    revoke: ({ session, contextId }, sender) =>
      inWindow(sender, async (environment) =>
        changed(session, contextId, true, await contexts.revokeSource(environment, session, contextId))
      ),
    prepare: ({ session, contextId, selection }, sender) =>
      inWindow(sender, async (environment) => {
        const binding = bindingOf(environment, session)
        if (!binding) return unclear
        return changed(
          session,
          contextId,
          true,
          await contexts.prepareSource(environment, contextId, binding, selection)
        )
      })
  })
}
