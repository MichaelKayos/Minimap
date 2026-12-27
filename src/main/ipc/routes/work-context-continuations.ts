/**
 * Anfragen der Fortsetzung in einem neuen Chat (M15, Ticket 70). Es zählt nur der Ordner des
 * Fensters; ein Fenster handelt als Nutzer. Gebunden wird nur an einen neuen Chat dieses Ordners,
 * dessen Identität der Hauptprozess aus der nativen Bindung liest; eine unbekannte Session bleibt
 * gesperrt. Nach einer Änderung erfahren alle Umgebungs-Fenster davon.
 */
import { workContextContinuations as entries } from '../../../shared/contract/work-context-continuations'
import type { WorkContextAccess } from '../../../shared/work-contexts/model'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import type { WorkContexts } from '../../work-contexts'
import { publish } from '../../page/publish'
import type { AppRouter } from '../sender'
import { sessionBinding, windowEnvironment, type SessionBindings } from './work-contexts'

const unclear = { reason: 'denied', cause: 'unclear-identity' } as const

export function routeWorkContextContinuations(
  router: AppRouter,
  contexts: WorkContexts,
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>,
  sessions: SessionBindings
): Disposable {
  const inWindow = windowEnvironment(registry)
  function changed<T>(session: string, reply: WorkContextAccess<T>) {
    if ('value' in reply)
      for (const { page } of registry.environmentPages()) publish(page, entries.changed, { session, at: Date.now() })
    return reply
  }
  return router.area(entries, {
    material: ({ id }, sender) => inWindow(sender, (environment) => contexts.continuationMaterial(environment, id)),
    list: (_input, sender) => inWindow(sender, (environment) => contexts.continuations(environment)),
    bind: ({ id, session, source, text, basis }, sender) =>
      inWindow(sender, async (environment) => {
        const binding = sessionBinding(sessions, environment, session)
        if (!binding) return unclear
        const input = { session: binding, source, text, basis }
        return changed(session, await contexts.bindContinuation(environment, id, input))
      }),
    drop: ({ session }, sender) =>
      inWindow(sender, async (environment) => changed(session, await contexts.dropContinuation(environment, session)))
  })
}
