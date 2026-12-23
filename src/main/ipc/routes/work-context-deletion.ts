/**
 * Anfragen des endgültigen Löschens (M15, Ticket 72). Ein Fenster löscht als Nutzer im Projekt
 * seines Ordners. Erst nach der bestätigten Transaktion erfahren alle Umgebungs-Fenster die Kennung
 * (ADR 0028); Sessions lesen ihre Beziehungen neu und zeigen „Quelle gelöscht“. Kein Name verlässt
 * den Hauptprozess, auch nicht im Protokoll.
 */
import { workContextDeletion as entries } from '../../../shared/contract/work-context-deletion'
import { workContexts } from '../../../shared/contract/work-contexts'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import { publish } from '../../page/publish'
import type { WorkContexts } from '../../work-contexts'
import type { AppRouter } from '../sender'
import { windowEnvironment } from './work-contexts'

export function routeWorkContextDeletion(
  router: AppRouter,
  contexts: Pick<WorkContexts, 'deletionScope' | 'deleteContext' | 'storeInfo'>,
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>
): Disposable {
  const inWindow = windowEnvironment(registry)
  return router.area(entries, {
    scope: ({ id }, sender) => inWindow(sender, (environment) => contexts.deletionScope(environment, id)),
    store: (_input, sender) => inWindow(sender, (environment) => contexts.storeInfo(environment)),
    remove: ({ id, scope }, sender) =>
      inWindow(sender, async (environment) => {
        const reply = await contexts.deleteContext(environment, id, scope)
        if ('value' in reply)
          for (const { page } of registry.environmentPages()) {
            publish(page, entries.deleted, { id, at: Date.now() })
            publish(page, workContexts.sessionsChanged, { at: Date.now() })
          }
        return reply
      })
  })
}
