/**
 * Anfragen des Zugriffs der Agenten-API (agenten-zugriff/17): jede gilt nur für die Umgebung des rufenden
 * Fensters. Ohne Umgebung (Startseite) ist die Liste leer und ändert nichts. Die Teile erst beim Aufruf gefragt.
 */
import { agentAccess } from '../../../shared/contract/agent-access'
import type { AccessRegister, OwnGlance, WindowAccessService } from '../../agent-api'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'

export interface AgentAccessRouteParts {
  register: Pick<AccessRegister, 'decline' | 'revoke' | 'revokeAllIn' | 'preGrant'>
  window: WindowAccessService
  /** Der Blick des Fensters mit dieser Kennung als `data:`-URL, für den Verweis „Bild“ im Composer (agenten-zugriff/11). */
  glance?: NativeGlance
}

/** Der Blick eines Fensters (`ownWindowGlance`), oder warum es keinen gibt. */
export type NativeGlance = OwnGlance

/** Was `RouteDependencies` dafür bekommt. */
export interface AgentAccessDependencies {
  /** Der Zugriff der Agenten-API im Fenster (agenten-zugriff/17). */
  agentAccess: AgentAccessRouteParts
}

export function routeAgentAccess(
  router: AppRouter,
  parts: AgentAccessRouteParts,
  registry: Pick<WindowRegistry, 'environmentOf'>
) {
  const environmentOf = (sender: Parameters<WindowRegistry['environmentOf']>[0]) => registry.environmentOf(sender)?.path
  return router.area(agentAccess, {
    list: (_input, sender) => {
      const environment = environmentOf(sender)
      return environment ? parts.window.list(environment) : { grants: [], requests: [] }
    },
    grant: (input, sender) => {
      const environment = environmentOf(sender)
      return environment ? parts.window.grant(environment, input) : { reason: 'no-environment' as const }
    },
    decline: ({ holder }, sender) => {
      const environment = environmentOf(sender)
      if (environment) parts.register.decline(holder, environment)
    },
    revoke: ({ holder }, sender) => {
      const environment = environmentOf(sender)
      if (environment) parts.register.revoke(holder, environment)
    },
    revokeAll: (_input, sender) => {
      const environment = environmentOf(sender)
      if (environment) parts.register.revokeAllIn(environment)
    },
    preGrants: async (_input, sender) => {
      const environment = environmentOf(sender)
      return environment ? parts.window.preGrants(environment) : []
    },
    setPreGrant: ({ holder, level }, sender) => {
      const environment = environmentOf(sender)
      if (environment) parts.register.preGrant(holder, environment, level)
    }
  })
}
