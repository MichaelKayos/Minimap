/**
 * Anfragen der abgeleiteten Dokumente (M15, Ticket 64). Es zählt nur der Ordner des Fensters; ein
 * Fenster handelt als Nutzer. Ereignisse gibt es keine: Zustand und Sperre entstehen bei jedem Lesen
 * aus den heutigen Rechten.
 */
import { workContextDerivations as entries } from '../../../shared/contract/work-context-derivations'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import type { WorkContexts } from '../../work-contexts'
import type { AppRouter } from '../sender'
import { routeWorkContextContinuations } from './work-context-continuations'
import { windowEnvironment, type SessionBindings } from './work-contexts'

export function routeWorkContextDerivations(
  router: AppRouter,
  contexts: WorkContexts,
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>,
  sessions: SessionBindings
): Disposable {
  const inWindow = windowEnvironment(registry)
  const derived = router.area(entries, {
    list: ({ id }, sender) => inWindow(sender, (environment) => contexts.derivations(environment, id)),
    overview: ({ id, purpose, replace }, sender) =>
      inWindow(sender, (environment) => contexts.overview(environment, id, purpose, replace)),
    redact: ({ id, derivationId, text }, sender) =>
      inWindow(sender, (environment) => contexts.redact(environment, id, derivationId, text)),
    release: ({ id, derivationId, digest, confirmOrigin }, sender) =>
      inWindow(sender, (environment) =>
        contexts.releaseDerivation(environment, id, derivationId, digest, confirmOrigin === true)
      ),
    discard: ({ id, derivationId }, sender) =>
      inWindow(sender, (environment) => contexts.discardDerivation(environment, id, derivationId))
  })
  // Die Fortsetzung in einem neuen Chat (Ticket 70) sichert ihre Übergabe als Ableitung des Nutzers.
  const continuations = routeWorkContextContinuations(router, contexts, registry, sessions)
  return { dispose: () => (derived.dispose(), continuations.dispose()) }
}
